// AI Sentiment Analysis for tickets (staff only).
//
// The latest customer message of every ticket gets a sentiment: positive, neutral or negative,
// with an estimated confidence. New customer messages are analyzed automatically by Gemini
// through the local AI proxy (server/aiProxy.js, started by `npm run dev`).
// When the proxy is not running (for example view/index.html opened from a file) or the free
// AI limit is reached, a simple keyword estimate is used instead and marked as "Estimated".
// Tickets that already existed when the feature first ran are estimated locally, so the demo
// data does not use up the free AI quota; staff can re-check any ticket with AI.
//
// Results live in db.sentiments (ticketId -> result), never on the ticket itself, so the
// customer APIs, which return whole tickets, never send them to customers.

import { readDb, mutate, onDbChange } from './store.js';
import { memberSession } from './roleData.js';
import { ApiError } from './api.js';

export const SENTIMENTS = ['positive', 'neutral', 'negative'];
export const SENTIMENT_LABELS = { positive: 'Positive', neutral: 'Neutral', negative: 'Negative' };
const PENDING_TIMEOUT = 60_000;

/* ───────────── Analysis: Gemini through the proxy, or a local estimate ───────────── */

const WORDS = {
  positive: [
    // A polite "thank you" at the end of a request is not praise, so only stronger phrases count.
    'thank you so much', 'thanks so much', 'thanks a lot', 'many thanks', 'thank you for', 'thanks for', 'great', 'excellent', 'love', 'perfect',
    'awesome', 'happy', 'appreciate', 'helpful', 'amazing', 'works now', 'fixed', 'solved', 'satisfied', 'acceptable',
    'شكراً جزيلاً', 'ممتاز', 'رائع', 'سعيد', 'جميل', 'تم حل',
    'çok teşekkür', 'harika', 'mükemmel', 'süper', 'memnun', 'çözüldü', 'sağol',
  ],
  negative: [
    'not working', "doesn't work", 'does not work', 'broken', 'error', 'fail', "can't", 'cannot', 'unable', 'wrong', 'bug', 'charged twice',
    'refund', 'angry', 'frustrat', 'terrible', 'awful', 'unacceptable', 'worst', 'cancel', 'disappoint', 'nobody', 'no one', 'still waiting', 'slow',
    'locked out', 'invalid', 'missing', 'failing', 'stuck', "won't", "isn't", 'too low', 'urgent', 'asap',
    'مشكلة', 'سيئ', 'لا أستطيع', 'لم يرد', 'غاضب', 'إلغاء', 'خطأ', 'لا يعمل',
    'sorun', 'hata', 'çalışmıyor', 'giremiyorum', 'sinir', 'kötü', 'berbat', 'iptal', 'kimse', 'rezalet', 'yavaş',
  ],
};

// Simple negation: "not happy" counts as negative, "no error" counts as nothing.
// A negation word right before the keyword or one word before it the keyword (English, Arabic), or "değil" right after it (Turkish).
const NEGATION_BEFORE = /(?:^|[\s,.!?،])(?:not|no|never|nothing|without|hardly|isn't|aren't|wasn't|don't|doesn't|didn't|لست|ليس|ليست|لا|لم|غير)\s+(?:\S+\s+)?$/;
const NEGATION_AFTER = /^\S*\s*değil/;

function countHits(t, words) {
  let plain = 0;
  let negated = 0;
  for (const w of words) {
    for (let i = t.indexOf(w); i !== -1; i = t.indexOf(w, i + w.length)) {
      const isNegated = NEGATION_BEFORE.test(t.slice(Math.max(0, i - 40), i)) || NEGATION_AFTER.test(t.slice(i + w.length, i + w.length + 15));
      if (isNegated) negated++; else plain++;
    }
  }
  return { plain, negated };
}

/** A quick keyword estimate, used only when the AI is not available. */
export function estimateSentiment(text) {
  const t = String(text).toLowerCase();
  const good = countHits(t, WORDS.positive);
  const bad = countHits(t, WORDS.negative);
  const pos = good.plain;
  const neg = bad.plain + good.negated;
  const sentiment = neg && neg >= pos ? 'negative' : pos > neg ? 'positive' : 'neutral';
  const strength = Math.abs(pos - neg) || (pos + neg ? 1 : 0);
  return {
    sentiment,
    confidence: sentiment === 'neutral' ? 0.5 : Math.min(0.8, 0.5 + strength * 0.1),
    emotion: { positive: 'gratitude', neutral: 'neutral', negative: 'frustration' }[sentiment],
    explanation: 'Estimated from keywords because the AI was not available.',
    source: 'estimate',
  };
}

async function askAi(text) {
  const res = await fetch('./api/ai/sentiment', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
    signal: AbortSignal.timeout(25_000),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body.error || 'The AI is not available.');
  return { ...body, source: 'ai' };
}

/** Analyze one text: Gemini when the proxy is running, otherwise the local estimate. */
export async function analyzeText(text) {
  try {
    return await askAi(text);
  } catch (e) {
    return { ...estimateSentiment(text), aiError: e.message };
  }
}

/** Is the local AI proxy running and does it have a key? (Never returns the key.) Cached for 30 s. */
let status = { at: 0, value: null };
export async function getAiStatus() {
  if (status.value && Date.now() - status.at < 30_000) return status.value;
  let value;
  try {
    const res = await fetch('./api/ai/status', { signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error();
    const { ready, model } = await res.json();
    value = { ready: Boolean(ready), model, running: true };
  } catch {
    value = { ready: false, model: null, running: false };
  }
  status = { at: Date.now(), value };
  return value;
}

/* ───────────── Which message does a ticket's sentiment come from ───────────── */

function latestCustomerMessage(db, ticketId) {
  let last = null;
  for (const m of db.messages) {
    if (m.ticketId === ticketId && m.authorType === 'customer' && !m.internal && m.body && (!last || m.createdAt >= last.createdAt)) last = m;
  }
  return last;
}

function save(ticketId, messageId, result) {
  mutate((db) => {
    db.sentiments ??= {};
    db.sentiments[ticketId] = {
      sentiment: result.sentiment,
      confidence: result.confidence,
      emotion: result.emotion,
      explanation: result.explanation,
      source: result.source,
      model: result.model ?? null,
      aiError: result.aiError ?? null,
      messageId,
      analyzedAt: new Date().toISOString(),
    };
  });
}

function markPending(ticketId, messageId) {
  mutate((db) => {
    db.sentiments ??= {};
    db.sentiments[ticketId] = { ...db.sentiments[ticketId], pending: { messageId, at: Date.now() } };
  });
}

/* ───────────── Automatic analysis of new customer messages ───────────── */
// Runs in every open tab. It reacts to any data change, so a message a customer sends
// (from their dashboard, the public help center or a staff-created ticket) is analyzed
// right away. A "pending" mark stops two tabs from analyzing the same message.

let started = false;
let running = false;
let again = false;

export function startSentimentWatcher() {
  if (started) return;
  started = true;
  onDbChange(() => queueMicrotask(run));
  run();
}

async function run() {
  if (running) { again = true; return; }
  running = true;
  try {
    for (;;) {
      const db = readDb();
      if (!db) return;
      const since = db.meta?.sentimentSince;
      if (!since) {
        mutate((d) => { d.meta ??= {}; d.meta.sentimentSince ??= new Date().toISOString(); });
        continue;
      }
      const todo = db.tickets
        .map((t) => ({ t, m: latestCustomerMessage(db, t.id), s: db.sentiments?.[t.id] }))
        .filter(({ m, s }) => m && s?.messageId !== m.id
          && !(s?.pending?.messageId === m.id && Date.now() - s.pending.at < PENDING_TIMEOUT));
      if (!todo.length) return;

      // Messages from before the feature started: estimate locally, all at once.
      const old = todo.filter(({ m }) => m.createdAt < since);
      if (old.length) {
        mutate((d) => {
          d.sentiments ??= {};
          for (const { t, m } of old) {
            d.sentiments[t.id] = { ...estimateSentiment(m.body), explanation: 'Estimated from keywords for older demo data. Use "Check with AI" for a Gemini result.', model: null, messageId: m.id, analyzedAt: new Date().toISOString() };
          }
        });
        continue;
      }

      // New messages: Gemini, one at a time (newest first).
      const { t, m } = todo.sort((a, b) => b.m.createdAt.localeCompare(a.m.createdAt))[0];
      markPending(t.id, m.id);
      save(t.id, m.id, await analyzeText(m.body));
    }
  } finally {
    running = false;
    if (again) { again = false; queueMicrotask(run); }
  }
}

/* ───────────── For staff pages ───────────── */

/** Sentiment of every ticket in the staff member's company: { ticketId: result }. */
export async function listTicketSentiments() {
  const { db, company } = memberSession();
  const ids = new Set(db.tickets.filter((t) => t.companyId === company.id).map((t) => t.id));
  return Object.fromEntries(Object.entries(db.sentiments ?? {}).filter(([id]) => ids.has(id)));
}

/** One ticket's sentiment and the customer message it was based on. */
export async function getTicketSentiment(ticketId) {
  const { db, company } = memberSession();
  if (!db.tickets.some((t) => t.id === ticketId && t.companyId === company.id)) throw new ApiError('This ticket does not exist.');
  const result = db.sentiments?.[ticketId] ?? null;
  const message = result && db.messages.find((m) => m.id === result.messageId);
  return { result, excerpt: message?.body?.slice(0, 160) ?? '' };
}

/** Analyze a ticket's latest customer message again with Gemini. */
export async function recheckTicketSentiment(ticketId) {
  const { db, company } = memberSession();
  if (!db.tickets.some((t) => t.id === ticketId && t.companyId === company.id)) throw new ApiError('This ticket does not exist.');
  const message = latestCustomerMessage(db, ticketId);
  if (!message) throw new ApiError('This ticket has no customer message to analyze.');
  markPending(ticketId, message.id);
  const result = await analyzeText(message.body);
  save(ticketId, message.id, result);
  if (result.source !== 'ai') throw new ApiError(`The AI could not be reached (${result.aiError}). A keyword estimate is shown instead.`);
  return result;
}

/** Keep only tickets with this sentiment ('all' keeps every ticket). */
export function filterBySentiment(tickets, sentiments, value) {
  if (!value || value === 'all') return tickets;
  return tickets.filter((t) => sentiments?.[t.id]?.sentiment === value);
}
