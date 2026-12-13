// The one browser-side client for the shared local AI proxy (server/aiProxy.js, started by `npm run dev`).
// Used by Sentiment Analysis (sentimentApi.js), Smart Ticket Routing (api.js) and the Quality
// Supervisor (geminiApi.js). The API key is never in the browser: the proxy adds it.
//
// When the proxy is not there (view/index.html opened from a file, or no key), callAi() throws and each
// feature uses its own simulated fallback, labelled as such on screen.

/** Could a proxy be running? Only when the page is served over http(s) (`npm run dev` / `npm run preview`). */
export const proxyPossible = () => typeof window !== 'undefined' && window.location.protocol.startsWith('http');

/**
 * Runs one AI task on the proxy and returns its checked JSON result (always with `model`).
 * Throws an Error with a readable message on any problem (no proxy, no key, limit, Gemini error, timeout).
 */
export async function callAi(task, body, { timeout = 25_000 } = {}) {
  if (!proxyPossible()) throw new Error('The AI proxy is not running (open the app with npm run dev).');
  let res;
  try {
    res = await fetch(`./api/ai/${task}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeout),
    });
  } catch (e) {
    throw new Error(e.name === 'TimeoutError' ? 'The AI took too long to answer.' : 'The AI proxy could not be reached.');
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || `The AI proxy answered with error ${res.status}.`);
  return json;
}

/** Is the proxy running and does it have a key? Never returns the key. Cached for 30 seconds. */
let status = { at: 0, value: null };
export async function getAiStatus() {
  if (status.value && Date.now() - status.at < 30_000) return status.value;
  let value = { ready: false, model: null, running: false };
  if (proxyPossible()) {
    try {
      const res = await fetch('./api/ai/status', { signal: AbortSignal.timeout(5000) });
      if (res.ok) {
        const { ready, model } = await res.json();
        value = { ready: Boolean(ready), model, running: true };
      }
    } catch { /* not running */ }
  }
  status = { at: Date.now(), value };
  return value;
}
