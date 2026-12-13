// Local AI proxy for Deskora. Runs inside the Vite dev server (`npm run dev`), on this
// computer only. The browser calls /api/ai/<task>; this file adds the Gemini API key and
// forwards the request to Google. The key is never sent to the browser or put in the build.
//
//   GET  /api/ai/status        -> { ready, model, tasks }
//   POST /api/ai/<task>        -> the task's JSON result (tasks are listed in aiTasks.js)
//
// Key: the GEMINI_API_KEY environment variable, or the line GEMINI_API_KEY=... in the file
// GEMINI_KEY_FILE (default: <your home folder>/.deskora-secrets/gemini.env). Never put it in the repo.

import { readFileSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { TASKS } from './aiTasks.js';

const MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const KEY_FILE = process.env.GEMINI_KEY_FILE || join(homedir(), '.deskora-secrets', 'gemini.env');
const API = 'https://generativelanguage.googleapis.com/v1beta/models';
const PER_MINUTE = 12; // stays under the Gemini free-tier request limit
const LOCAL = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

// Read the key on every request, so it can be added or changed without restarting.
function apiKey() {
  if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY.trim();
  if (!existsSync(KEY_FILE)) return '';
  const line = readFileSync(KEY_FILE, 'utf8').split(/\r?\n/).find((l) => l.startsWith('GEMINI_API_KEY='));
  return line ? line.slice('GEMINI_API_KEY='.length).trim() : '';
}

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
  const res = await fetch(`${API}/${MODEL}:generateContent`, {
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

async function handle(req, res) {
  // Only this computer may use the proxy, even if the dev server is opened to the network.
  if (!LOCAL.has(req.socket.remoteAddress)) return send(res, 403, { error: 'The AI proxy only answers this computer.' });
  const name = (req.url || '/').split('?')[0].replace(/^\/+|\/+$/g, '');

  if (req.method === 'GET' && name === 'status') {
    return send(res, 200, { ready: Boolean(apiKey()), model: MODEL, tasks: Object.keys(TASKS) });
  }
  const task = Object.hasOwn(TASKS, name) ? TASKS[name] : null;
  if (req.method !== 'POST' || !task) return send(res, 404, { error: 'Unknown AI task.' });

  const key = apiKey();
  if (!key) return send(res, 503, { error: `No Gemini API key. Add GEMINI_API_KEY to ${KEY_FILE}.` });

  let prompt;
  try {
    prompt = task.input(await readBody(req));
  } catch (e) {
    return send(res, 400, { error: e instanceof SyntaxError ? 'Send JSON.' : e.message });
  }
  if (overLimit()) return send(res, 429, { error: 'Too many AI requests. Try again in a minute.' });

  try {
    return send(res, 200, { ...(await askGemini(task, prompt, key)), model: MODEL });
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
      console.log(`  AI proxy: /api/ai using ${MODEL} (API key ${apiKey() ? 'found' : `missing - add it to ${KEY_FILE}`})`);
    });
  };
  return { name: 'deskora-ai-proxy', configureServer: mount, configurePreviewServer: mount };
}
