// Real AI (Google Gemini) behind the AI Quality Supervisor. Hassan.
//
// Nothing about it is shown on screen: when a key is available, "Check reply" and the review made
// when a ticket is solved use Gemini; otherwise (or when a call fails) the simulated rules are used.
//
// The API key is NEVER in the browser, the code, view/index.html or GitHub. It is GEMINI_API_KEY in the
// git-ignored .env.local, read by the Vite dev server (vite.config.js), which proxies /api/gemini to Google
// and adds the key itself. So it works only with `npm run dev`; the double-click build uses the simulated AI.
//
// Note for the team: calling Google from the browser is not allowed by AGENTS.md (frontend only,
// no external API). A real product would call Gemini from a backend.

export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const ENDPOINT = './api/gemini/models'; // local proxy in the Vite dev server (vite.config.js)

/** True when the dev server's proxy has a key, so the quality reviewer can use the real AI. */
export function geminiAvailable() {
  // eslint-disable-next-line no-undef
  return import.meta.env.DEV && typeof __GEMINI_PROXY__ !== 'undefined' && __GEMINI_PROXY__ === true;
}

/** Sends one prompt to Gemini and returns the parsed JSON answer. Throws on any problem. */
async function askGemini(prompt) {
  if (!geminiAvailable()) throw new Error('The AI is not connected.');
  const model = DEFAULT_GEMINI_MODEL;
  const res = await fetch(`${ENDPOINT}/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
    }),
  });
  if (!res.ok) {
    let message = `The AI answered with error ${res.status}.`;
    try {
      const body = await res.json();
      if (body?.error?.message) message = `AI error: ${body.error.message}`;
    } catch { /* keep the status message */ }
    throw new Error(message);
  }
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
  try {
    return { json: JSON.parse(text.replace(/^```(json)?|```$/g, '').trim()), model };
  } catch {
    throw new Error('The AI did not answer in the expected format.');
  }
}

const n = (v) => Math.max(0, Math.min(100, Math.round(Number(v) || 0)));
const list = (v, max = 6) => (Array.isArray(v) ? v.map((x) => String(x)).filter(Boolean).slice(0, max) : []);

/** Real-AI version of the pre-send reply check. */
export async function geminiCheckReply({ body, customerName, subject }) {
  const prompt = `You are a customer-support quality coach for a help desk called Deskora.
Rate this draft reply from a support agent to a customer, before it is sent.
Ticket subject: ${JSON.stringify(subject ?? '')}
Customer first name: ${JSON.stringify(customerName ?? '')}
Draft reply: ${JSON.stringify(body)}

Answer with JSON only, in this shape:
{"tone": 0-100, "empathy": 0-100, "clarity": 0-100,
 "warnings": ["short sentence", ...],
 "suggestion": "a friendlier, clear version of the same reply that greets the customer by first name, or null if the draft is already very good"}
Score tone and politeness, empathy, and clarity. Keep warnings short (max 5).`;
  const { json, model } = await askGemini(prompt);
  return {
    criteria: { tone: n(json.tone), empathy: n(json.empathy), clarity: n(json.clarity) },
    warnings: list(json.warnings, 5),
    suggestion: json.suggestion ? String(json.suggestion) : null,
    model,
  };
}

/** Real-AI review of a solved ticket's conversation. `speed` comes from the ticket's own timing. */
export async function geminiReviewTicket({ subject, conversation, rating, speed }) {
  const prompt = `You are a customer-support quality supervisor for a help desk called Deskora.
Review how the support agent handled this solved ticket.
Subject: ${JSON.stringify(subject)}
Customer rating: ${rating ? `${rating}/5` : 'not rated'}
Conversation (oldest first):
${conversation.map((m) => `${m.fromCustomer ? 'CUSTOMER' : 'AGENT'}: ${m.body}`).join('\n')}

Answer with JSON only, in this shape:
{"tone": 0-100, "empathy": 0-100, "clarity": 0-100, "resolution": 0-100,
 "flags": [zero or more of "rude", "no_greeting", "too_short", "shouting", "low_rating"],
 "tips": ["1 to 3 short coaching tips for the agent"]}
"resolution" means how well the agent solved the problem.`;
  const { json, model } = await askGemini(prompt);
  return {
    criteria: { tone: n(json.tone), empathy: n(json.empathy), clarity: n(json.clarity), resolution: n(json.resolution), speed },
    flags: list(json.flags).filter((f) => ['rude', 'no_greeting', 'too_short', 'shouting', 'low_rating'].includes(f)),
    tips: list(json.tips, 3),
    model,
  };
}
