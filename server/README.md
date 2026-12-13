# Deskora local AI proxy

One small proxy shared by all Deskora AI features. It runs inside `npm run dev` (Vite plugin in `vite.config.js`), on this computer only, and is the only code that calls Google Gemini.

## Setup
- Key: `GEMINI_API_KEY` environment variable, or the line `GEMINI_API_KEY=...` in `<home folder>/.deskora-secrets/gemini.env` (outside the repo). Never commit or paste it.
- Optional: `GEMINI_MODEL` (default `gemini-3.5-flash-lite`, free tier), `GEMINI_KEY_FILE`.
- The terminal shows `AI proxy: /api/ai using <model> (API key found)` when it is ready.

## Interface
| Request | Answer |
|---|---|
| `GET /api/ai/status` | `{ "ready": true, "model": "gemini-3.5-flash-lite", "tasks": ["sentiment"] }` (never the key) |
| `POST /api/ai/<task>` with JSON body | `200` with the task's JSON result plus `"model"` |

Errors are JSON `{ "error": "readable message" }`: `400` bad input, `403` not from this computer, `404` unknown task, `429` more than 12 requests a minute or Gemini free-tier limit, `502` Gemini error (one automatic retry first), `503` no key.

Task `sentiment`: body `{ "text": "customer message" }` (max 2000 characters) returns
`{ "sentiment": "positive|neutral|negative", "confidence": 0-1, "emotion": "...", "explanation": "...", "model": "..." }`.

## Adding a feature (for teammates)
1. Add one entry to `TASKS` in `server/aiTasks.js`: `input(body)` returns the prompt (throw an Error for bad input), `system` instructions, `schema` (Gemini JSON schema) and `clean(output)` to check the answer.
2. Call `fetch('./api/ai/<task>', { method: 'POST', ... })` from your own `src/data/<feature>Api.js`, never from pages.
3. Always have a fallback: `view/index.html` opened from a file has no proxy.
4. Send only synthetic demo text: free-tier content may be used by Google to improve its products.
