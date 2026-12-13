// AI Quality Supervisor (simulated AI). Trello: "(13) AI Quality Supervisor", branch hassan.
//
// Scores how support agents answered solved tickets, and checks a reply before it is sent.
// By default there is NO real AI: simple word rules and the ticket's own numbers (first reply time,
// customer rating) give each ticket a 0–100 score, labelled "Simulated AI". DEMO: when Gemini is
// connected (geminiApi.js), "Check reply" and the review made when a ticket is solved use it instead.
//
// Reviews are calculated from the shared database each time they are read, so they always
// match the current tickets and messages. Saved on the ticket: `qualityAlertedAt` (so a quality
// alert is sent once) and `aiReview` (when Gemini reviewed it).
//
// Who sees what:
//   Support agent   → only their own reviews (getMyQuality, getTicketQuality on their tickets)
//   Company admin   → the whole team (getCompanyQuality). Admins need the `quality.view` permission;
//                     the owner always has it. Needs a plan with reports (Growth or Business).
//   Super admin     → average quality per company (getPlatformQuality)
//   Customer        → nothing. No function here accepts a customer session.

import { mutate } from './store.js';
import { emitNotification } from './api.js';
import { getPlan, planAllows } from './plans.js';
import { ROLES } from './roles.js';
import { geminiAvailable, geminiCheckReply, geminiReviewTicket } from './geminiApi.js';
import {
  memberSession, platformSession, fail, clean, now, average, firstResponseMs, publicUser, companyStatus,
} from './roleData.js';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const ADMINS = [ROLES.OWNER, ROLES.ADMIN];

/* ───────────────────────── Scoring rules ───────────────────────── */

/** The 5 criteria and how much each one counts in the total score (weights add up to 1). */
export const QUALITY_CRITERIA = [
  { key: 'tone', label: 'Tone & politeness', weight: 0.25 },
  { key: 'empathy', label: 'Empathy', weight: 0.2 },
  { key: 'clarity', label: 'Clarity', weight: 0.2 },
  { key: 'resolution', label: 'Solved the problem', weight: 0.2 },
  { key: 'speed', label: 'Speed', weight: 0.15 },
];

/** Score levels. */
export function qualityLevel(score) {
  if (score == null) return { key: 'none', label: 'No score', tone: 'neutral' };
  if (score >= 85) return { key: 'excellent', label: 'Excellent', tone: 'good' };
  if (score >= 70) return { key: 'good', label: 'Good', tone: 'info' };
  if (score >= 50) return { key: 'needs_work', label: 'Needs work', tone: 'warn' };
  return { key: 'poor', label: 'Poor', tone: 'critical' };
}

/** Red flags the reviewer can raise. */
export const QUALITY_FLAGS = {
  rude: 'Rude or dismissive words',
  no_greeting: 'No greeting',
  too_short: 'Reply too short to help',
  shouting: 'Shouting (capital letters or !!!)',
  late_reply: 'First reply after 24 hours',
  low_rating: 'Customer rated 1–2 stars',
};

const RUDE = [
  'stupid', 'idiot', 'dumb', 'obviously', 'calm down', 'not my problem', 'not my job', 'whatever',
  'as i said', 'as i already said', 'read the docs', 'read the manual', 'your fault', "can't help you",
  'cannot help you', 'deal with it', 'stop asking', 'figure it out', 'no idea',
];
const EMPATHY = [
  'sorry', 'apolog', 'understand', 'thank', 'appreciate', 'happy to help', 'glad to help',
  'i know how', 'frustrating', 'no worries', 'great question',
];
const GREETING = /^\s*(hi|hello|hey|dear|good (morning|afternoon|evening)|merhaba|selam)\b/i;
const CLOSING = /(let (me|us) know|any (other )?questions|happy to help|feel free|have a (great|nice|good))/i;
const STEPS = /(^|\n)\s*(\d+[.)]|-|•)\s|\bstep\b|\bfirst\b|\bthen\b|\bgo to\b|→/i;

const clamp = (n) => Math.max(0, Math.min(100, Math.round(n)));
const lower = (s) => clean(s).toLowerCase();

/** Scores the words of one or more replies. Used by the pre-send check and the ticket review. */
function textScores(text) {
  const t = clean(text);
  const low = t.toLowerCase();
  const letters = t.replace(/[^a-zA-Z]/g, '');
  const capsShare = letters.length > 15 ? letters.replace(/[^A-Z]/g, '').length / letters.length : 0;
  const rudeHits = RUDE.filter((w) => low.includes(w));
  const empathyHits = EMPATHY.filter((w) => low.includes(w)).length;
  const shouting = capsShare > 0.5 || /!{2,}/.test(t);
  const greeted = GREETING.test(t);
  const closed = CLOSING.test(t);
  const words = t.split(/\s+/).filter(Boolean).length;

  const tone = 100 - rudeHits.length * 35 - (shouting ? 25 : 0) - (greeted ? 0 : 10);
  const empathy = 45 + Math.min(empathyHits, 3) * 15 + (greeted ? 10 : 0) - rudeHits.length * 15;
  let clarity = 60;
  if (words < 6) clarity = 25;
  else if (words < 15) clarity = 50;
  else if (words > 250) clarity = 60;
  else clarity = 75;
  if (STEPS.test(t)) clarity += 15;
  if (closed) clarity += 10;

  const flags = [];
  if (rudeHits.length) flags.push('rude');
  if (!greeted) flags.push('no_greeting');
  if (words < 6) flags.push('too_short');
  if (shouting) flags.push('shouting');

  return { tone: clamp(tone), empathy: clamp(empathy), clarity: clamp(clarity), flags, rudeHits, greeted, closed, words };
}

const TIPS = {
  tone: 'Keep a calm, friendly tone: avoid words like "obviously" or "as I said", and never write in capitals.',
  empathy: 'Show you understand the problem: thank the customer and say sorry for the trouble before the solution.',
  clarity: 'Give clear steps (1, 2, 3) and end with "Let me know if anything is still unclear."',
  resolution: 'Check the problem is really fixed before you mark the ticket solved, and ask the customer to confirm.',
  speed: 'Send a first reply within 4 hours, even if it is only to say you are looking into it.',
  no_greeting: 'Start every reply with a greeting and the customer\'s name, for example "Hi Jordan,".',
};

function weighted(criteria) {
  return clamp(QUALITY_CRITERIA.reduce((sum, c) => sum + criteria[c.key] * c.weight, 0));
}

function tipsFor(criteria, flags) {
  const weakest = [...QUALITY_CRITERIA].sort((a, b) => criteria[a.key] - criteria[b.key]);
  const tips = weakest.filter((c) => criteria[c.key] < 80).slice(0, 2).map((c) => TIPS[c.key]);
  if (flags.includes('no_greeting') && tips.length < 3) tips.push(TIPS.no_greeting);
  return tips.length ? tips : ['Great work. Keep answering this way.'];
}

const isSolved = (t) => t.status === 'resolved' || t.status === 'closed';

/**
 * The review of one solved ticket, or null if there is nothing to review
 * (not solved yet, no agent assigned, or no reply to the customer).
 */
function reviewTicket(db, t) {
  if (!isSolved(t) || !t.assigneeId) return null;
  const replies = db.messages
    .filter((m) => m.ticketId === t.id && m.authorType === 'agent' && !m.internal)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  // Nothing to judge without a reply to the customer: such tickets are not reviewed.
  if (replies.length === 0) return null;

  // Each reply is scored on its words; the ticket gets the average, and the worst reply's flags.
  const scored = replies.map((m) => textScores(m.body));
  const avg = (k) => average(scored.map((s) => s[k]));
  let flags = [...new Set(scored.flatMap((s) => s.flags))];
  // A greeting in the first reply is enough: follow-up replies do not need one.
  if (scored[0].greeted) flags = flags.filter((f) => f !== 'no_greeting');

  const ms = firstResponseMs(db, t);
  let speed = 55;
  if (ms != null) speed = ms <= HOUR ? 100 : ms <= 4 * HOUR ? 85 : ms <= DAY ? 65 : 40;
  if (ms != null && ms > DAY) flags.push('late_reply');

  let resolution = t.rating ? t.rating.score * 20 : 75;
  const lastAgent = replies[replies.length - 1].createdAt;
  const customerAfter = db.messages.filter((m) => m.ticketId === t.id && m.authorType === 'customer' && m.createdAt > lastAgent);
  if (customerAfter.length) resolution -= 15; // the customer still had something to say after the last answer
  if (t.rating && t.rating.score <= 2) flags.push('low_rating');

  let criteria = { tone: avg('tone'), empathy: avg('empathy'), clarity: avg('clarity'), resolution: clamp(resolution), speed };
  Object.keys(criteria).forEach((k) => { criteria[k] = clamp(criteria[k]); });

  // A saved Gemini review replaces the simulated one, unless an agent replied after it was made.
  const ai = t.aiReview && t.aiReview.at >= lastAgent ? t.aiReview : null;
  let tips;
  if (ai) {
    criteria = { ...ai.criteria, speed };
    const timing = flags.filter((f) => f === 'late_reply' || f === 'low_rating');
    flags = [...new Set([...ai.flags, ...timing])];
    tips = ai.tips.length ? ai.tips : tipsFor(criteria, flags);
  }

  const score = weighted(criteria);
  return {
    ticketId: t.id,
    number: t.number,
    subject: t.subject,
    companyId: t.companyId,
    agentId: t.assigneeId,
    score,
    level: qualityLevel(score),
    criteria,
    flags,
    tips: tips ?? tipsFor(criteria, flags),
    replies: replies.length,
    solvedAt: t.resolvedAt ?? t.updatedAt,
    engine: ai ? 'gemini' : 'simulated',
    model: ai?.model ?? null,
    simulated: !ai,
  };
}

function companyReviews(db, companyId) {
  return db.tickets
    .filter((t) => t.companyId === companyId)
    .map((t) => reviewTicket(db, t))
    .filter(Boolean)
    .sort((a, b) => String(b.solvedAt).localeCompare(String(a.solvedAt)));
}

function criteriaAverages(reviews) {
  return Object.fromEntries(QUALITY_CRITERIA.map((c) => [c.key, reviews.length ? clamp(average(reviews.map((r) => r.criteria[c.key]))) : null]));
}

/**
 * Where a set of reviews came from, so pages never label Gemini results as simulated (integration fix):
 * kind 'gemini' (all by Gemini), 'simulated' (all by the rules), 'mixed' (both) or 'none' (no reviews).
 */
export function resultSource(reviews) {
  const gemini = reviews.filter((r) => r.engine === 'gemini').length;
  const simulated = reviews.length - gemini;
  const kind = !reviews.length ? 'none' : !gemini ? 'simulated' : !simulated ? 'gemini' : 'mixed';
  return { kind, gemini, simulated };
}
const sourceFields = (reviews) => {
  const source = resultSource(reviews);
  return { source, simulated: source.kind === 'simulated' };
};

function avgScore(reviews) {
  return reviews.length ? clamp(average(reviews.map((r) => r.score))) : null;
}

/** Average score for each of the last `weeks` weeks, oldest first. */
function weeklyTrend(reviews, weeks = 6) {
  const out = [];
  for (let i = weeks - 1; i >= 0; i -= 1) {
    const end = Date.now() - i * 7 * DAY;
    const start = end - 7 * DAY;
    const inWeek = reviews.filter((r) => {
      const at = new Date(r.solvedAt).getTime();
      return at > start && at <= end;
    });
    out.push({ label: i === 0 ? 'This week' : `${i}w ago`, score: avgScore(inWeek), count: inWeek.length });
  }
  return out;
}

function flagCounts(reviews) {
  const counts = {};
  reviews.forEach((r) => r.flags.forEach((f) => { counts[f] = (counts[f] ?? 0) + 1; }));
  return Object.entries(counts)
    .map(([key, count]) => ({ key, label: QUALITY_FLAGS[key] ?? key, count }))
    .sort((a, b) => b.count - a.count);
}

/** Admins need `quality.view` (owners always have it); the plan must include reports. */
function adminQualityAccess(user, company) {
  if (!planAllows(company.plan, 'reports')) {
    return { allowed: false, reason: 'plan', message: `The AI Quality Supervisor is part of the Growth and Business plans. Your plan is ${getPlan(company.plan).name}.` };
  }
  if (user.role === ROLES.ADMIN) {
    const allowed = company.permissions?.admin;
    if (allowed && !allowed.includes('quality.view')) {
      return { allowed: false, reason: 'permission', message: 'Your company owner has not given admins the "See quality reviews" permission.' };
    }
  }
  return { allowed: true };
}

/* ───────────────────────── Pre-send reply check (agents and admins) ───────────────────────── */

/** Removes rude phrases and shouting, and adds a greeting and a closing line. */
function friendlierReply(text, customerName) {
  let body = clean(text).replace(/!{2,}/g, '.');
  RUDE.forEach((w) => {
    body = body.replace(new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\']/g, '\\$&')}\\b[,.!]?\\s*`, 'gi'), '');
  });
  // Tidy the gaps the removed words leave behind: " ." → ".", ".." → ".".
  body = body.replace(/\s+([.,!?])/g, '$1').replace(/([.,!?])[.,!?]+/g, '$1').replace(/\s{2,}/g, ' ').trim();
  const letters = body.replace(/[^a-zA-Z]/g, '');
  if (letters.length > 15 && letters.replace(/[^A-Z]/g, '').length / letters.length > 0.5) {
    body = body.toLowerCase().replace(/(^\s*\w|[.?!]\s+\w)/g, (m) => m.toUpperCase());
  }
  body = body.replace(GREETING, '').replace(/^[\s,!.]+/, '').trim();
  if (body) body = body[0].toUpperCase() + body.slice(1);
  const first = clean(customerName).split(/\s+/)[0] || 'there';
  const empathy = EMPATHY.some((w) => body.toLowerCase().includes(w)) ? '' : 'Thanks for reaching out, and sorry for the trouble. ';
  const closing = CLOSING.test(body) ? '' : '\n\nLet me know if anything is still unclear. I am happy to help.';
  return `Hi ${first},\n\n${empathy}${body || 'I am looking into this for you now.'}${closing}`;
}

/**
 * Checks a reply before it is sent. Nothing is saved.
 * Returns a score for tone, empathy and clarity, warnings, and a friendlier version.
 */
export async function checkReply(ticketId, body) {
  const { db, company } = memberSession();
  if (!clean(body)) fail('Write a reply first, then check it.');
  const t = db.tickets.find((x) => x.id === ticketId && x.companyId === company.id);
  if (!t) fail('This ticket does not exist.');
  const customer = db.customers.find((c) => c.id === t.customerId);

  // Real AI when Gemini is connected (demo). Falls back to the rules on any error.
  if (geminiAvailable()) {
    try {
      const g = await geminiCheckReply({ body: clean(body), customerName: clean(customer?.name).split(/\s+/)[0], subject: t.subject });
      const gScore = clamp(g.criteria.tone * 0.4 + g.criteria.empathy * 0.3 + g.criteria.clarity * 0.3);
      return {
        score: gScore,
        level: qualityLevel(gScore),
        criteria: g.criteria,
        warnings: g.warnings,
        ok: gScore >= 85 && g.warnings.length === 0,
        suggestion: g.suggestion,
        engine: 'gemini',
        model: g.model,
        simulated: false,
      };
    } catch (e) {
      console.warn('AI reply check failed, used the simulated check.', e.message);
    }
  }

  const s = textScores(body);
  const score = clamp(s.tone * 0.4 + s.empathy * 0.3 + s.clarity * 0.3);
  const warnings = [];
  if (s.rudeHits.length) warnings.push(`Sounds rude or dismissive: "${s.rudeHits.join('", "')}".`);
  if (s.flags.includes('shouting')) warnings.push('Too many capital letters or exclamation marks. It reads as shouting.');
  if (!s.greeted) warnings.push(`No greeting. Start with "Hi ${clean(customer?.name).split(/\s+/)[0] || 'there'},".`);
  if (s.words < 6) warnings.push('Very short. Explain what you did or what the customer should do next.');
  if (s.empathy < 60) warnings.push('No empathy. Thank the customer or say sorry for the trouble.');
  if (!s.closed && s.words >= 6) warnings.push('No closing line. Invite the customer to reply if something is still unclear.');
  return {
    score,
    level: qualityLevel(score),
    criteria: { tone: s.tone, empathy: s.empathy, clarity: s.clarity },
    warnings,
    ok: warnings.length === 0 || (score >= 85 && !s.rudeHits.length),
    suggestion: warnings.length ? friendlierReply(body, customer?.name) : null,
    engine: 'simulated',
    simulated: true,
  };
}

/* ───────────────────────── One ticket (staff only, never customers) ───────────────────────── */

export async function getTicketQuality(ticketId) {
  const { db, user, company } = memberSession();
  const t = db.tickets.find((x) => x.id === ticketId && x.companyId === company.id);
  if (!t) fail('This ticket does not exist.');
  if (user.role === ROLES.AGENT && t.assigneeId !== user.id) return { hidden: true };
  if (ADMINS.includes(user.role) && !adminQualityAccess(user, company).allowed) return { hidden: true };
  return { review: reviewTicket(db, t), solved: isSolved(t) };
}

/**
 * Asks the real AI to review a solved ticket and saves the result on the ticket as `aiReview`.
 * Called automatically when a ticket is marked Resolved or Closed. Does nothing without a key,
 * and keeps the simulated review if the call fails.
 */
export async function reviewSolvedTicketWithAi(ticketId) {
  if (!geminiAvailable()) return;
  const { db, user, company } = memberSession();
  const t = db.tickets.find((x) => x.id === ticketId && x.companyId === company.id);
  if (!t) fail('This ticket does not exist.');
  const base = reviewTicket(db, { ...t, aiReview: null });
  if (!base) return;
  const conversation = db.messages
    .filter((m) => m.ticketId === t.id && !m.internal)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((m) => ({ fromCustomer: m.authorType === 'customer', body: m.body }));
  let g;
  try {
    g = await geminiReviewTicket({ subject: t.subject, conversation, rating: t.rating?.score, speed: base.criteria.speed });
  } catch (e) {
    console.warn('AI ticket review failed, kept the simulated review.', e.message);
    return;
  }
  mutate((d) => {
    d.tickets.find((x) => x.id === t.id).aiReview = { criteria: g.criteria, flags: g.flags, tips: g.tips, model: g.model, at: now() };
  });
}

/**
 * Sends one "quality_flag" notification to the company admins (and the agent)
 * when a solved ticket scores Poor or has a rude reply. Called after a ticket is marked resolved or closed.
 */
export async function alertIfPoorQuality(ticketId) {
  const { db, company } = memberSession();
  const t = db.tickets.find((x) => x.id === ticketId && x.companyId === company.id);
  if (!t || t.qualityAlertedAt) return null;
  const review = reviewTicket(db, t);
  // Alert on a Poor score, or on any rude reply even if the average is higher.
  if (!review || (review.level.key !== 'poor' && !review.flags.includes('rude'))) return null;
  mutate((d) => { d.tickets.find((x) => x.id === t.id).qualityAlertedAt = now(); });
  await emitNotification({
    type: 'quality_flag',
    title: `Quality alert on #${t.number}: ${review.score}/100 (${review.level.label})`,
    body: `${t.subject} · ${review.flags.map((f) => QUALITY_FLAGS[f]).join(', ') || 'Needs a look'}`,
    link: `/app/tickets/${t.id}`,
    companyId: t.companyId,
    roles: ADMINS,
    userIds: [t.assigneeId],
  });
  return review;
}

/* ───────────────────────── Support agent: My quality ───────────────────────── */

export async function getMyQuality() {
  const { db, user, company } = memberSession([ROLES.AGENT]);
  const mine = companyReviews(db, company.id).filter((r) => r.agentId === user.id);
  const criteria = criteriaAverages(mine);
  const ranked = QUALITY_CRITERIA.filter((c) => criteria[c.key] != null).sort((a, b) => criteria[b.key] - criteria[a.key]);
  const weekAgo = Date.now() - 7 * DAY;
  const thisWeek = mine.filter((r) => new Date(r.solvedAt).getTime() >= weekAgo);
  return {
    average: avgScore(mine),
    level: qualityLevel(avgScore(mine)),
    reviewed: mine.length,
    criteria,
    best: ranked[0] ?? null,
    weakest: ranked[ranked.length - 1] ?? null,
    trend: weeklyTrend(mine),
    tips: mine.length ? tipsFor(criteria, flagCounts(mine).map((f) => f.key)) : [],
    weekly: { count: thisWeek.length, average: avgScore(thisWeek), flagged: thisWeek.filter((r) => r.flags.length && r.score < 70).length },
    recent: mine.slice(0, 8),
    ...sourceFields(mine),
  };
}

/* ───────────────────────── Company admin: Quality Supervisor page ───────────────────────── */

export async function getCompanyQuality() {
  const { db, user, company } = memberSession(ADMINS);
  const access = adminQualityAccess(user, company);
  if (!access.allowed) return { locked: true, ...access };

  const reviews = companyReviews(db, company.id);
  const agents = db.users
    .filter((u) => u.companyId === company.id && [ROLES.AGENT, ROLES.ADMIN, ROLES.OWNER].includes(u.role))
    .map((u) => {
      const theirs = reviews.filter((r) => r.agentId === u.id);
      const crit = criteriaAverages(theirs);
      const weakest = QUALITY_CRITERIA.filter((c) => crit[c.key] != null).sort((a, b) => crit[a.key] - crit[b.key])[0];
      return {
        agent: publicUser(u),
        reviewed: theirs.length,
        average: avgScore(theirs),
        level: qualityLevel(avgScore(theirs)),
        weakest: weakest ? { ...weakest, value: crit[weakest.key] } : null,
        flagged: theirs.filter((r) => r.score < 70).length,
      };
    })
    .filter((a) => a.reviewed > 0)
    .sort((a, b) => b.average - a.average);

  const nameOf = (id) => db.users.find((u) => u.id === id)?.name ?? 'Unknown';
  return {
    locked: false,
    average: avgScore(reviews),
    level: qualityLevel(avgScore(reviews)),
    reviewed: reviews.length,
    flaggedCount: reviews.filter((r) => r.score < 70).length,
    criteria: criteriaAverages(reviews),
    trend: weeklyTrend(reviews),
    agents,
    flagged: reviews.filter((r) => r.score < 70).sort((a, b) => a.score - b.score).slice(0, 12).map((r) => ({ ...r, agentName: nameOf(r.agentId) })),
    commonFlags: flagCounts(reviews),
    all: reviews.map((r) => ({ ...r, agentName: nameOf(r.agentId) })),
    ...sourceFields(reviews),
  };
}

/* ───────────────────────── Super admin: quality per company ───────────────────────── */

export async function getPlatformQuality() {
  const { db } = platformSession();
  const rows = db.companies.map((c) => {
    const reviews = companyReviews(db, c.id);
    const monthAgo = Date.now() - 30 * DAY;
    const recent = reviews.filter((r) => new Date(r.solvedAt).getTime() >= monthAgo);
    const older = reviews.filter((r) => new Date(r.solvedAt).getTime() < monthAgo);
    const now30 = avgScore(recent);
    const before = avgScore(older);
    return {
      company: { id: c.id, name: c.name, plan: getPlan(c.plan).name, status: companyStatus(c) },
      reviewed: reviews.length,
      average: avgScore(reviews),
      level: qualityLevel(avgScore(reviews)),
      last30: now30,
      change: now30 != null && before != null ? now30 - before : null,
      flagged: reviews.filter((r) => r.score < 70).length,
      source: resultSource(reviews),
    };
  }).sort((a, b) => (a.average ?? 101) - (b.average ?? 101));
  const all = rows.filter((r) => r.average != null);
  return {
    rows,
    platformAverage: all.length ? clamp(average(all.map((r) => r.average))) : null,
    reviewed: rows.reduce((s, r) => s + r.reviewed, 0),
    falling: rows.filter((r) => r.change != null && r.change <= -5).length,
    belowGood: all.filter((r) => r.average < 70).length,
    source: (() => {
      const gemini = rows.reduce((n, r) => n + r.source.gemini, 0);
      const simulated = rows.reduce((n, r) => n + r.source.simulated, 0);
      return { kind: !(gemini + simulated) ? 'none' : !gemini ? 'simulated' : !simulated ? 'gemini' : 'mixed', gemini, simulated };
    })(),
  };
}
