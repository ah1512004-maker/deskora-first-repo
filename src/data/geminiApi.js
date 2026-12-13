// Real AI (Google Gemini) behind the AI Quality Supervisor. Hassan.
//
// When the shared local AI proxy is running with a key (`npm run dev`), "Check reply" and the review
// made when a ticket is solved use Gemini; otherwise (or when a call fails) the simulated rules in
// qualityApi.js are used. Every result says which one produced it (engine: 'gemini' | 'simulated').
//
// Integration: this file now calls the team's one shared proxy (server/aiProxy.js, tasks
// "quality-reply" and "quality-review", through aiClient.js). The prompts, JSON schemas and answer
// checks live in server/aiTasks.js. The API key is never in the browser, the code or view/index.html.

import { callAi, proxyPossible } from './aiClient.js';

export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

/** True when the page is served by `npm run dev`, so the shared proxy may answer. Calls still fall back on any error. */
export function geminiAvailable() {
  return proxyPossible();
}

/** Real-AI version of the pre-send reply check. Throws on any problem (the caller falls back). */
export async function geminiCheckReply({ body, customerName, subject }) {
  const r = await callAi('quality-reply', { body, customerName, subject });
  return { criteria: r.criteria, warnings: r.warnings ?? [], suggestion: r.suggestion ?? null, model: r.model };
}

/** Real-AI review of a solved ticket's conversation. `speed` comes from the ticket's own timing. */
export async function geminiReviewTicket({ subject, conversation, rating, speed }) {
  const r = await callAi('quality-review', { subject, conversation, rating });
  return { criteria: { ...r.criteria, speed }, flags: r.flags ?? [], tips: r.tips ?? [], model: r.model };
}
