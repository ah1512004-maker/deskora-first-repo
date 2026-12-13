// The one shared local AI proxy for Deskora (Sentiment Analysis, Smart Ticket Routing, Quality Supervisor).
// Runs inside the Vite dev server (`npm run dev`), on this computer only. The browser calls /api/ai/<task>;
// this file adds the Gemini API key and forwards the request to Google. The key never reaches the browser
// or the build. Interface: server/README.md.
//
//   GET  /api/ai/status        -> { ready, model, tasks }
//   POST /api/ai/<task>        -> the task's JSON result (tasks are listed in aiTasks.js)
//
// Key and model (first one found wins; read on every request, so no restart is needed):
//   1. the GEMINI_API_KEY / GEMINI_MODEL environment variables
//   2. GEMINI_API_KEY=... / GEMINI_MODEL=... in .env.local in the repo root (git-ignored by *.local)
//   3. GEMINI_API_KEY=... in GEMINI_KEY_FILE (default: <your home folder>/.deskora-secrets/gemini.env)
// Never put the key in a tracked file, in src/ or in a VITE_ variable.

import { readFileSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { TASKS } from './aiTasks.js';

const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
const KEY_FILE = process.env.GEMINI_KEY_FILE || join(homedir(), '.deskora-secrets', 'gemini.env');
const ENV_LOCAL = resolve(process.cwd(), '.env.local');
const API = 'https://generativelanguage.googleapis.com/v1beta/models';
const PER_MINUTE = 12; // shared by all AI tasks; stays under the Gemini free-tier request limit
const LOCAL = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

/** The value of NAME=... in a simple env file, or ''. */
function fromFile(file, name) {
  if (!existsSync(file)) return '';
  const line = readFileSync(file, 'utf8').split(/\r?\n/).find((l) => l.trim().startsWith(`${name}=`));
  return line ? line.slice(line.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '') : '';
}

function setting(name) {
  return process.env[name]?.trim() || fromFile(ENV_LOCAL, name) || (name === 'GEMINI_API_KEY' ? fromFile(KEY_FILE, name) : '');
}
const apiKey = () => setting('GEMINI_API_KEY');
const modelName = () => setting('GEMINI_MODEL') || DEFAULT_MODEL;

let recent = [];
function overLimit() {
  const now = Date.now();
  recent = recent.filter((t) => now - t < 60_000);
  if (recent.length >= PER_MINUTE) return true;
  recent.push(now);
  return false;
}

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

async function readBody(req) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 20_000) throw new Error('The request is too large.');
  }
  return raw ? JSON.parse(raw) : {};
}

// Gemini sometimes answers 500/503 ("overloaded") or the network drops: try once more after a short pause.
async function askGemini(task, prompt, key) {
  try {
    return await askGeminiOnce(task, prompt, key);
  } catch (e) {
    if (e.status === 429 || e.name === 'TimeoutError' || e instanceof SyntaxError || e.permanent) throw e;
    await new Promise((r) => setTimeout(r, 1500));
    return askGeminiOnce(task, prompt, key);
  }
}

async function askGeminiOnce(task, prompt, key) {
  const res = await fetch(`${API}/${modelName()}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: task.system }] },
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json', responseSchema: task.schema, temperature: 0 },
    }),
    signal: AbortSignal.timeout(20_000),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(res.status === 429 ? 'The free AI limit was reached. Try again in a minute.' : `Gemini answered with an error (HTTP ${res.status}).`);
    error.status = res.status === 429 ? 429 : 502;
    error.permanent = res.status < 500; // e.g. a wrong key or request: retrying will not help
    throw error;
  }
  const answer = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
  return task.clean(JSON.parse(answer));
}

/** Handles one /api/ai request. Exported for the proxy tests. */
export async function handle(req, res) {
  // Only this computer may use the proxy, even if the dev server is opened to the network.
  if (!LOCAL.has(req.socket.remoteAddress)) return send(res, 403, { error: 'The AI proxy only answers this computer.' });
  const name = (req.url || '/').split('?')[0].replace(/^\/+|\/+$/g, '');

  if (req.method === 'GET' && name === 'status') {
    return send(res, 200, { ready: Boolean(apiKey()), model: modelName(), tasks: Object.keys(TASKS) });
  }
  const task = Object.hasOwn(TASKS, name) ? TASKS[name] : null;
  if (req.method !== 'POST' || !task) return send(res, 404, { error: 'Unknown AI task.' });

  const key = apiKey();
  if (!key) return send(res, 503, { error: `No Gemini API key. Add GEMINI_API_KEY to .env.local or ${KEY_FILE}.` });

  let prompt;
  try {
    prompt = task.input(await readBody(req));
  } catch (e) {
    return send(res, 400, { error: e instanceof SyntaxError ? 'Send JSON.' : e.message });
  }
  if (overLimit()) return send(res, 429, { error: 'Too many AI requests. Try again in a minute.' });

  try {
    return send(res, 200, { ...(await askGemini(task, prompt, key)), model: modelName() });
  } catch (e) {
    // Never echo Google's raw error: it could contain request details.
    return send(res, e.status ?? 502, { error: e.name === 'TimeoutError' ? 'Gemini took too long to answer.' : e.message.split(key).join('[key]') });
  }
}

/** Vite plugin: serves the proxy at /api/ai during `npm run dev` and `npm run preview`. */
export function aiProxy() {
  const mount = (server) => {
    server.middlewares.use('/api/ai', (req, res) => {
      handle(req, res).catch(() => send(res, 500, { error: 'The AI proxy failed.' }));
    });
    server.httpServer?.once('listening', () => {
      console.log(`  AI proxy: /api/ai using ${modelName()} for ${Object.keys(TASKS).join(', ')} (API key ${apiKey() ? 'found' : 'missing - see server/README.md'})`);
    });
  };
  return { name: 'deskora-ai-proxy', configureServer: mount, configurePreviewServer: mount };
}
