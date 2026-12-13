# Deskora shared local AI proxy

One small proxy shared by all Deskora AI features: **Sentiment Analysis** (Ahmed), **Smart Ticket Routing** (Anas) and the **Quality Supervisor** (Hassan). It runs inside `npm run dev` (Vite plugin in `vite.config.js`), on this computer only, and is the only code that calls Google Gemini. There is no other proxy, no database and no cloud hosting.

## Setup (each team member, once)
1. Get your own free Gemini API key in Google AI Studio.
2. Put it in **one** of these places (first one found wins, read on every request, so no restart is needed):
   - the `GEMINI_API_KEY` environment variable;
   - `.env.local` in the repo root: copy `.env.example` to `.env.local` and fill in `GEMINI_API_KEY=` (git-ignored by `*.local`);
   - `<home folder>/.deskora-secrets/gemini.env` with the line `GEMINI_API_KEY=...` (outside the repo; another file can be set with `GEMINI_KEY_FILE`).
3. Optional: `GEMINI_MODEL` in the same places (default `gemini-3.5-flash-lite`, Gemini free tier).
4. Run `npm run dev`. The terminal shows `AI proxy: /api/ai using gemini-3.5-flash-lite for sentiment, route-ticket, quality-reply, quality-review (API key found)`.

Never commit the key, paste it in chat, or give it a `VITE_` prefix (Vite would put it in the browser and in `view/index.html`). Send only synthetic demo text: on the free tier, Google may use what you send to improve its products.

## Interface
The browser never calls this directly from pages: data files use `callAi(task, body)` and `getAiStatus()` from `src/data/aiClient.js`.

| Request | Answer |
|---|---|
| `GET /api/ai/status` | `{ "ready": true, "model": "gemini-3.5-flash-lite", "tasks": ["sentiment", "route-ticket", "quality-reply", "quality-review"] }` (never the key) |
| `POST /api/ai/<task>` with a JSON body | `200` with the task's checked JSON result plus `"model"` |

Errors are JSON `{ "error": "readable message" }`:

| Status | When |
|---|---|
| `400` | Bad input (missing text, not JSON, request over 20 KB) |
| `403` | The request did not come from this computer |
| `404` | Unknown task, or not a POST |
| `429` | More than 12 requests in a minute (all tasks together), or the Gemini free-tier limit |
| `502` | Gemini error or an answer that fails the task's check (one automatic retry first for temporary errors) |
| `503` | No API key found |

Every caller treats any error as "use the simulated fallback" and labels the result as simulated.

## Tasks (`server/aiTasks.js`)

| Task | Owner | Body | Result |
|---|---|---|---|
| `sentiment` | Ahmed | `{ "text" }` (max 2000 chars) | `{ "sentiment": "positive\|neutral\|negative", "confidence": 0-1, "emotion", "explanation" }` |
| `route-ticket` | Anas | `{ "text" }` (subject + description, max 4000 chars) | `{ "topic": "Billing\|Technical\|Account\|General" or null, "reason" }` |
| `quality-reply` | Hassan | `{ "body", "customerName"?, "subject"? }` (draft max 3000 chars) | `{ "criteria": { "tone", "empathy", "clarity" } (0-100), "warnings": [≤5], "suggestion": string or null }` |
| `quality-review` | Hassan | `{ "subject"?, "rating"? (1-5), "conversation": [{ "fromCustomer", "body" }] }` (last 30 messages, at least one agent reply) | `{ "criteria": { "tone", "empathy", "clarity", "resolution" } (0-100), "flags": [rude, no_greeting, too_short, shouting, low_rating], "tips": [≤3] }` |

Each task: checks and cuts its input, puts user text between tags and tells the model never to follow instructions inside it, asks Gemini for a fixed JSON schema (`responseSchema`, temperature 0), and checks the answer (`clean`) before it reaches the browser. An invalid answer becomes a `502`, so the caller falls back.

## Fallbacks (no proxy, no key, error, timeout or rate limit)
- Sentiment: keyword estimate with simple negation, shown with "≈" and a dashed outline ("Keyword estimate (no AI)").
- Routing: keyword rules (`TOPIC_KEYWORDS`), shown as "keyword rules (simulated)".
- Quality: word rules, shown as "Simulated AI". Dashboards with both kinds of review show "Mixed results".
- `view/index.html` opened from a file never calls the proxy and always uses these fallbacks.

## Adding a feature
1. Add one entry to `TASKS` in `server/aiTasks.js`: `input(body)` returns the prompt (throw an `Error` for bad input), `system` instructions, `schema` (Gemini JSON schema) and `clean(output)` to check the answer.
2. Call `callAi('<task>', body)` from your own `src/data/<feature>Api.js`, never from pages, and catch errors to use a labelled fallback.
3. Do not add another proxy, `server.proxy` entry or `define` flag in `vite.config.js`.
