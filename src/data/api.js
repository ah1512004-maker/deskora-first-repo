// The app's API. Every function is async and behaves like a call to a backend:
// it checks who is logged in, only touches that user's company, and throws
// ApiError with a readable message when something is wrong.
// To move to a real server, replace the bodies of these functions with fetch() calls.

import {
  readDb, mutate, uid, hashPassword, getSessionUserId, setSessionUserId,
} from './store.js';
import { getPlan, planAllows, periodTotal, TRIAL_DAYS } from './plans.js';
import { ROLES, STAFF_ROLES, NOTIFICATION_TYPES, defaultPrefs } from './roles.js';
import { callAi, proxyPossible } from './aiClient.js';

const DAY = 86_400_000;

export class ApiError extends Error {}

const fail = (msg) => { throw new ApiError(msg); };
const now = () => new Date().toISOString();
const clean = (s) => String(s ?? '').trim();
const isEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

function publicUser(u) {
  if (!u) return null;
  const { password, ...rest } = u;
  return rest;
}

function slugify(name) {
  return clean(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'company';
}

/**
 * The logged-in user and their company, or an error.
 * By default only company staff (owner, admin, agent) may call workspace
 * functions. This is a simulation of access control, not real security.
 */
function session(db = readDb(), roles = STAFF_ROLES) {
  const user = db.users.find((u) => u.id === getSessionUserId() && u.status === 'active');
  if (!user) fail('Please log in again.');
  if (roles && !roles.includes(user.role)) fail('You do not have permission to do that.');
  const company = db.companies.find((c) => c.id === user.companyId) ?? null;
  return { db, user, company };
}

/** Any logged-in user, whatever the role (profile, notifications…). */
function anySession(db = readDb()) {
  return session(db, null);
}

/* ───────────────────────── Notifications (internal) ───────────────────────── */

/**
 * Creates notifications inside a mutate() call.
 * Recipients: `userIds`, and/or every active user of `companyId` whose role is in `roles`
 * (super admins are matched without a company). Users who switched the type off are skipped,
 * and so is `exceptUserId` (the person who caused the event).
 */
function pushNotifications(db, { type, title, body = '', link = '', companyId = null, roles = [], userIds = [], exceptUserId = null }) {
  const recipients = db.users.filter((u) => u.status === 'active'
    && u.id !== exceptUserId
    && (userIds.includes(u.id) || (roles.includes(u.role) && (u.role === ROLES.SUPER_ADMIN || u.companyId === companyId)))
    && u.prefs?.notifications?.[type] !== false);
  db.notifications ??= [];
  recipients.forEach((u) => db.notifications.push({
    id: uid('n'), userId: u.id, companyId: u.companyId ?? null, type, title, body,
    // Customers do not use the staff ticket pages: their links open the same ticket in the customer area.
    link: u.role === ROLES.CUSTOMER && link.startsWith('/app/tickets/') ? link.replace('/app/tickets/', '/app/customer/tickets/') : link,
    read: false, createdAt: now(),
  }));
  return recipients.length;
}

const customerUserOf = (db, ticket) => db.users.find((u) => u.role === ROLES.CUSTOMER && u.customerId === ticket.customerId && u.status === 'active');

// Ready-made events. Call them inside mutate((db) => …) when you add new features.
export const notifyEvents = {
  newTicket: (db, t, exceptUserId) => pushNotifications(db, {
    type: 'new_ticket', title: `New ticket #${t.number}`, body: t.subject, link: `/app/tickets/${t.id}`,
    companyId: t.companyId, roles: STAFF_ROLES, exceptUserId,
  }),
  ticketAssigned: (db, t, exceptUserId) => t.assigneeId && pushNotifications(db, {
    type: 'ticket_assigned', title: `Ticket #${t.number} assigned to you`, body: t.subject, link: `/app/tickets/${t.id}`,
    userIds: [t.assigneeId], exceptUserId,
  }),
  agentReplied: (db, t) => {
    const cu = customerUserOf(db, t);
    return cu && pushNotifications(db, { type: 'ticket_reply', title: `New reply on #${t.number}`, body: t.subject, link: `/app/customer/tickets/${t.id}`, userIds: [cu.id] });
  },
  customerReplied: (db, t) => pushNotifications(db, t.assigneeId
    ? { type: 'ticket_reply', title: `Customer replied on #${t.number}`, body: t.subject, link: `/app/tickets/${t.id}`, userIds: [t.assigneeId] }
    : { type: 'ticket_reply', title: `Customer replied on #${t.number}`, body: t.subject, link: `/app/tickets/${t.id}`, companyId: t.companyId, roles: [ROLES.OWNER, ROLES.ADMIN] }),
  statusChanged: (db, t) => {
    const cu = customerUserOf(db, t);
    return cu && pushNotifications(db, { type: 'ticket_status', title: `Request #${t.number} is now ${t.status}`, body: t.subject, link: `/app/customer/tickets/${t.id}`, userIds: [cu.id] });
  },
  ticketRated: (db, t, score) => pushNotifications(db, {
    type: 'ticket_rating', title: `New rating: ${score} ★`, body: `Ticket #${t.number}: ${t.subject}`, link: `/app/tickets/${t.id}`,
    companyId: t.companyId, roles: [ROLES.OWNER, ROLES.ADMIN], userIds: t.assigneeId ? [t.assigneeId] : [],
  }),
  subscriptionChanged: (db, company, title, body = '') => pushNotifications(db, {
    type: 'subscription', title, body, link: '/app/company-admin/subscription', companyId: company.id, roles: [ROLES.OWNER, ROLES.ADMIN],
  }),
  platform: (db, title, body = '', link = '/app/super-admin') => pushNotifications(db, {
    type: 'platform', title, body, link, roles: [ROLES.SUPER_ADMIN],
  }),
  ticketReturned: (db, t, agent) => pushNotifications(db, {
    type: 'ticket_assigned', title: `Ticket #${t.number} was passed back`, body: `${agent.name}: not their topic. Assign it to another agent.`,
    link: '/app/company-admin/assignment', companyId: t.companyId, roles: [ROLES.OWNER, ROLES.ADMIN],
  }),
};

/* ───────────────────────── AI smart ticket routing (Gemini, keyword rules as fallback) ───────────────────────── */

const AI_TOPICS = ['Billing', 'Technical', 'Account', 'General'];

const TOPIC_KEYWORDS = {
  Billing: ['invoice', 'invoices', 'billing', 'bill', 'charge', 'charged', 'charges', 'payment', 'payments', 'pay', 'paid', 'refund', 'price', 'pricing', 'plan', 'subscription', 'receipt', 'card', 'seat', 'seats', 'cost', 'lira'],
  Technical: ['error', 'errors', 'bug', 'crash', 'crashes', 'api', 'webhook', 'webhooks', 'export', 'import', 'sync', 'slow', 'broken', 'not working', 'fail', 'fails', 'failing', 'integration', 'upload', 'csv', 'timeout', '500', '404'],
  Account: ['login', 'log in', 'sign in', 'password', 'account', 'two-step', 'two-factor', '2fa', 'locked', 'username', 'profile', 'email address', 'permission', 'permissions', 'invite', 'teammate', 'admin', 'sso'],
  General: ['question', 'how do i', 'how can i', 'information', 'feedback', 'suggestion', 'idea', 'feature', 'documentation', 'help center'],
};

/**
 * Agent experience for smart routing (Anas; updated during team integration).
 * db.agentTopics holds each agent's earlier history per topic (seeded demo data). From now on every solved
 * ticket adds 1, ONCE, to the agent who actually handled it: the agent who sent the last reply to the customer
 * (not simply the latest assignee). The credit is saved as ticket.experienceCredit, so more replies, Resolved ->
 * Closed, reopening and solving again, a pass back or a reassignment never count the same ticket twice.
 * Topic: the routing topic (ticket.ai.topic), or the category for older tickets when it is one of the 4 topics.
 * Call inside mutate() after the status changed. Returns the credit, or null when nothing was counted.
 */
export function creditTicketExperience(db, t) {
  if (t.experienceCredit || (t.status !== 'resolved' && t.status !== 'closed')) return null;
  const topic = t.ai ? t.ai.topic : (AI_TOPICS.includes(t.category) ? t.category : null);
  if (!topic) return null;
  const agentIds = new Set(db.users.filter((u) => u.companyId === t.companyId && u.role === ROLES.AGENT).map((u) => u.id));
  const last = db.messages
    .filter((m) => m.ticketId === t.id && m.authorType === 'agent' && !m.internal && agentIds.has(m.authorId))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .at(-1);
  if (!last) return null; // no agent replied: nobody handled it (yet)
  db.agentTopics ??= {};
  db.agentTopics[last.authorId] ??= {};
  db.agentTopics[last.authorId][topic] = (db.agentTopics[last.authorId][topic] ?? 0) + 1;
  t.experienceCredit = { agentId: last.authorId, topic, at: now() };
  return t.experienceCredit;
}

/**
 * Reads a new, saved ticket and assigns it. Call it after the ticket is saved (not inside mutate()).
 * Topic: Gemini through the shared local AI proxy (task "route-ticket" in server/aiTasks.js, key added server-side).
 * No proxy (view/index.html, no key), an error or a slow answer: the keyword rules below.
 * Topic found: the active agent who answered the most tickets on it (tie: fewer open tickets).
 * No topic or no agent with that topic: the active agent with the fewest open tickets.
 */
export async function routeTicketWithAI(ticketId, text) {
  let topic = null;
  let keywords = [];
  let source = 'keywords';
  let model = null;

  // Gemini through the team's shared local AI proxy (server/aiProxy.js, task "route-ticket").
  // The proxy checks the answer is one of the 4 topics or none; any error falls back to the keyword rules.
  if (proxyPossible()) {
    try {
      const answer = await callAi('route-ticket', { text: String(text ?? '').slice(0, 4000) }, { timeout: 8000 });
      topic = AI_TOPICS.includes(answer.topic) ? answer.topic : null;
      source = 'gemini';
      model = answer.model ?? null;
    } catch {
      // No proxy or key, rate limit, Gemini error or too slow: keyword rules below.
    }
  }

  if (source === 'keywords') {
    const words = String(text ?? '').toLowerCase();
    // Whole words only, so "pay" does not match "display". Keywords hold only letters, digits, spaces and "-".
    const has = (kw) => new RegExp(`(^|[^a-z0-9])${kw}([^a-z0-9]|$)`).test(words);
    for (const [name, list] of Object.entries(TOPIC_KEYWORDS)) {
      const found = list.filter(has);
      if (found.length > keywords.length) { topic = name; keywords = found; }
    }
  }

  return mutate((db) => {
    const ticket = db.tickets.find((t) => t.id === ticketId);
    // Someone may have assigned it while we waited for the answer.
    if (!ticket || ticket.assigneeId) return ticket?.ai ?? null;
    const agents = db.users
      .filter((u) => u.companyId === ticket.companyId && u.role === ROLES.AGENT && u.status === 'active')
      .map((u) => ({
        u,
        answered: topic ? db.agentTopics?.[u.id]?.[topic] ?? 0 : 0,
        open: db.tickets.filter((t) => t.assigneeId === u.id && (t.status === 'open' || t.status === 'pending')).length,
      }));
    const experts = agents.filter((a) => a.answered > 0).sort((a, b) => b.answered - a.answered || a.open - b.open);
    const pick = experts[0] ?? [...agents].sort((a, b) => a.open - b.open)[0];
    if (pick) ticket.assigneeId = pick.u.id;
    ticket.ai = {
      simulated: source !== 'gemini', source, model, topic, keywords, method: experts.length ? 'expert' : 'fallback',
      agentId: pick?.u.id ?? null, agentName: pick?.u.name ?? null, answered: pick?.answered ?? 0, openTickets: pick?.open ?? 0, at: now(),
    };
    notifyEvents.ticketAssigned(db, ticket);
    return ticket.ai;
  });
}

function requireRole(user, roles) {
  if (!roles.includes(user.role)) fail('You do not have permission to do that.');
}

function requireFeature(company, feature) {
  if (!planAllows(company.plan, feature)) fail(`Your ${getPlan(company.plan).name} plan does not include this feature. Upgrade on the Billing page.`);
}

function seatsUsed(db, companyId) {
  return db.users.filter((u) => u.companyId === companyId && u.status !== 'removed' && STAFF_ROLES.includes(u.role)).length;
}

function validateCard(card) {
  const digits = clean(card?.number).replace(/\s+/g, '');
  if (!/^\d{12,19}$/.test(digits)) fail('Enter a valid card number.');
  if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(clean(card.exp))) fail('Enter the expiry date as MM/YY.');
  const [mm, yy] = card.exp.split('/').map(Number);
  if (new Date(2000 + yy, mm) < new Date()) fail('That card has expired.');
  if (!/^\d{3,4}$/.test(clean(card.cvc))) fail('Enter the 3 or 4 digit security code.');
  if (!clean(card.name)) fail('Enter the name on the card.');
  const brand = digits.startsWith('4') ? 'Visa' : /^5[1-5]/.test(digits) ? 'Mastercard' : digits.startsWith('3') ? 'Amex' : 'Card';
  // Only the brand and last 4 digits are kept, never the full number or the code.
  return { brand, last4: digits.slice(-4), exp: card.exp, name: clean(card.name) };
}

function createInvoice(db, company, amount) {
  const count = db.invoices.length;
  const invoice = {
    id: uid('inv'),
    companyId: company.id,
    number: `DSK-${1001 + count}`,
    plan: company.plan,
    cycle: company.cycle,
    seats: seatsUsed(db, company.id),
    amount,
    status: 'paid',
    date: now(),
  };
  db.invoices.push(invoice);
  return invoice;
}

/* ───────────────────────── Auth ───────────────────────── */

export async function getMe() {
  const db = readDb();
  const user = db?.users.find((u) => u.id === getSessionUserId() && u.status === 'active');
  if (!user) return null;
  return { user: publicUser(user), company: db.companies.find((c) => c.id === user.companyId) };
}

export async function login(email, password) {
  const db = readDb();
  const hash = await hashPassword(password);
  const user = db.users.find((u) => u.email.toLowerCase() === clean(email).toLowerCase() && u.status === 'active');
  if (!user || user.password !== hash) fail('Wrong email or password.');
  const company = user.companyId && db.companies.find((c) => c.id === user.companyId);
  // Simulated: a workspace suspended by the Super Admin cannot be used until it is reactivated.
  if (company?.suspended) fail(`The ${company.name} workspace is suspended. Contact Deskora support.`);
  setSessionUserId(user.id);
  return publicUser(user);
}

export async function logout() {
  setSessionUserId(null);
}

export async function signup({ name, email, password, companyName, plan, cycle, card }) {
  if (!clean(name)) fail('Enter your name.');
  if (!isEmail(clean(email))) fail('Enter a valid work email.');
  if (String(password ?? '').length < 8) fail('Use a password with at least 8 characters.');
  if (!clean(companyName)) fail('Enter your company name.');
  const savedCard = validateCard(card);
  const hash = await hashPassword(password);

  const user = mutate((db) => {
    if (db.users.some((u) => u.email.toLowerCase() === clean(email).toLowerCase() && u.status !== 'removed')) {
      fail('An account with this email already exists. Try logging in.');
    }
    let slug = slugify(companyName);
    while (db.companies.some((c) => c.slug === slug)) slug = `${slugify(companyName)}-${Math.floor(Math.random() * 900 + 100)}`;

    const company = {
      id: uid('co'),
      name: clean(companyName),
      slug,
      supportEmail: clean(email),
      brandColor: '#7c3aed',
      plan: getPlan(plan).id,
      cycle: cycle === 'annual' ? 'annual' : 'monthly',
      status: 'trialing',
      trialEndsAt: new Date(Date.now() + TRIAL_DAYS * DAY).toISOString(),
      currentPeriodEnd: new Date(Date.now() + TRIAL_DAYS * DAY).toISOString(),
      card: savedCard,
      nextTicketNumber: 1001,
      createdAt: now(),
    };
    const owner = {
      id: uid('u'),
      companyId: company.id,
      name: clean(name),
      email: clean(email),
      password: hash,
      role: 'owner',
      status: 'active',
      color: '#7c3aed',
      prefs: defaultPrefs(),
      createdAt: now(),
    };
    db.companies.push(company);
    db.users.push(owner);
    notifyEvents.platform(db, 'New company signed up', `${company.name} started a trial of ${getPlan(company.plan).name}.`);
    // A welcome ticket so the inbox is not empty on day one.
    const customer = { id: uid('c'), companyId: company.id, name: 'Deskora Team', email: 'hello@deskora.app', org: 'Deskora', createdAt: now() };
    db.customers.push(customer);
    const ticket = {
      id: uid('t'), companyId: company.id, number: company.nextTicketNumber++, subject: 'Welcome to Deskora 👋',
      status: 'open', priority: 'low', customerId: customer.id, assigneeId: owner.id, channel: 'email', tags: ['welcome'],
      createdAt: now(), updatedAt: now(),
    };
    db.tickets.push(ticket);
    db.messages.push({
      id: uid('m'), ticketId: ticket.id, authorType: 'customer', authorId: customer.id, internal: false, createdAt: now(),
      body: `Hi ${clean(name).split(' ')[0]}, welcome aboard!\n\nThis is a ticket. Reply below to try the composer, or add an internal note that only your team can see. When you are done, mark it as resolved.\n\nYour public help center is live at /help/${slug}. Share it with your customers so they can send you requests.`,
    });
    return owner;
  });
  setSessionUserId(user.id);
  return publicUser(user);
}

export async function changePassword(current, next) {
  const { user } = anySession();
  if ((await hashPassword(current)) !== user.password) fail('Your current password is not correct.');
  if (String(next ?? '').length < 8) fail('Use a new password with at least 8 characters.');
  const hash = await hashPassword(next);
  mutate((db) => { db.users.find((u) => u.id === user.id).password = hash; });
}

export async function updateProfile({ name, email, color }) {
  const { user } = anySession();
  if (!clean(name)) fail('Enter your name.');
  if (!isEmail(clean(email))) fail('Enter a valid email.');
  mutate((db) => {
    if (db.users.some((u) => u.id !== user.id && u.status !== 'removed' && u.email.toLowerCase() === clean(email).toLowerCase())) fail('Another account uses this email.');
    const u = db.users.find((x) => x.id === user.id);
    Object.assign(u, { name: clean(name), email: clean(email) });
    if (color) u.color = color;
    // Keep the linked customer record in step for customer accounts.
    const c = u.customerId && db.customers.find((x) => x.id === u.customerId);
    if (c) Object.assign(c, { name: u.name, email: u.email });
  });
}

/** Saves the user's preferences (notification types, digest, language, time zone). */
export async function updatePreferences(patch) {
  const { user } = anySession();
  mutate((db) => {
    const u = db.users.find((x) => x.id === user.id);
    const prefs = { ...defaultPrefs(), ...u.prefs, ...patch };
    prefs.notifications = { ...defaultPrefs().notifications, ...u.prefs?.notifications, ...patch.notifications };
    u.prefs = prefs;
  });
}

/* ───────────────────────── Password reset (simulated) ───────────────────────── */

/**
 * Starts a password reset. A real app would email the link. Here the link is
 * returned so the demo can show it on screen. Unknown emails get the same
 * message so the page does not reveal who has an account.
 */
export async function requestPasswordReset(email) {
  if (!isEmail(clean(email))) fail('Enter a valid email.');
  return mutate((db) => {
    const user = db.users.find((u) => u.email.toLowerCase() === clean(email).toLowerCase() && u.status === 'active');
    if (!user) return { token: null };
    const token = uid('reset');
    db.passwordResets ??= [];
    db.passwordResets.push({ token, userId: user.id, expiresAt: new Date(Date.now() + 30 * 60_000).toISOString(), used: false });
    return { token };
  });
}

export async function resetPassword(token, password) {
  if (String(password ?? '').length < 8) fail('Use a password with at least 8 characters.');
  const hash = await hashPassword(password);
  mutate((db) => {
    const r = db.passwordResets?.find((x) => x.token === token);
    if (!r || r.used || new Date(r.expiresAt) < new Date()) fail('This reset link is invalid or has expired. Ask for a new one.');
    db.users.find((u) => u.id === r.userId).password = hash;
    r.used = true;
  });
}

/* ───────────────────────── Customer accounts ───────────────────────── */

/** Companies a customer can register with (for the sign-up form). */
export async function listPublicCompanies() {
  return readDb().companies.map((c) => ({ name: c.name, slug: c.slug }));
}

/** A customer creates a login for one company's help center, then is logged in. */
export async function registerCustomer({ name, email, password, companySlug }) {
  if (!clean(name)) fail('Enter your name.');
  if (!isEmail(clean(email))) fail('Enter a valid email.');
  if (String(password ?? '').length < 8) fail('Use a password with at least 8 characters.');
  const hash = await hashPassword(password);
  const user = mutate((db) => {
    const company = companyBySlug(db, companySlug);
    if (db.users.some((u) => u.status !== 'removed' && u.email.toLowerCase() === clean(email).toLowerCase())) fail('An account with this email already exists. Try logging in.');
    const customer = findOrCreateCustomer(db, company.id, name, email);
    const u = {
      id: uid('u'), companyId: company.id, customerId: customer.id, name: clean(name), email: clean(email), password: hash,
      role: ROLES.CUSTOMER, status: 'active', color: '#0f766e', prefs: defaultPrefs(), createdAt: now(),
    };
    db.users.push(u);
    return u;
  });
  setSessionUserId(user.id);
  return publicUser(user);
}

/** The logged-in customer's own tickets (never internal notes). For the Customer dashboard. */
export async function listMyTickets() {
  const { db, user } = session(readDb(), [ROLES.CUSTOMER]);
  return db.tickets
    .filter((t) => t.customerId === user.customerId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    // Staff-only AI data (routing, quality review, experience) is never sent to customers.
    .map(({ ai, aiReview, qualityAlertedAt, returned, experienceCredit, ...t }) => ({
      ...t,
      rating: t.rating ?? null,
      messages: db.messages.filter((m) => m.ticketId === t.id && !m.internal).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    }));
}

/** A customer rates a resolved or closed ticket from 1 to 5. */
export async function rateTicket(ticketId, score, comment = '') {
  const { user } = session(readDb(), [ROLES.CUSTOMER]);
  const n = Number(score);
  if (!(n >= 1 && n <= 5)) fail('Pick a rating from 1 to 5.');
  mutate((db) => {
    const t = db.tickets.find((x) => x.id === ticketId && x.customerId === user.customerId);
    if (!t) fail('This ticket does not exist.');
    if (!['resolved', 'closed'].includes(t.status)) fail('You can rate a request once it is resolved.');
    // One rating per ticket, stored on the ticket (the same field the role pages read).
    t.rating = { score: n, comment: clean(comment), createdAt: now() };
    notifyEvents.ticketRated(db, t, n);
  });
}

/** Ratings for the logged-in staff member's company. For the Company Admin and Agent dashboards. */
export async function listRatings() {
  const { db, company } = session();
  return db.tickets
    .filter((t) => t.companyId === company.id && t.rating)
    .map((t) => ({ ticketId: t.id, companyId: t.companyId, customerId: t.customerId, agentId: t.assigneeId, ...t.rating }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/* ───────────────────────── Platform (Super Admin) ───────────────────────── */

/** Every company on the platform with simple counts. For the Super Admin dashboard. */
export async function listPlatformCompanies() {
  const { db } = session(readDb(), [ROLES.SUPER_ADMIN]);
  return db.companies.map((c) => ({
    id: c.id, name: c.name, slug: c.slug, plan: c.plan, cycle: c.cycle, status: c.status, createdAt: c.createdAt,
    members: db.users.filter((u) => u.companyId === c.id && STAFF_ROLES.includes(u.role) && u.status === 'active').length,
    customers: db.customers.filter((x) => x.companyId === c.id).length,
    tickets: db.tickets.filter((t) => t.companyId === c.id).length,
  }));
}

/* ───────────────────────── Notifications ───────────────────────── */

/** The logged-in user's notifications, newest first. Every role can call this. */
export async function listNotifications({ unreadOnly = false } = {}) {
  const { db, user } = anySession();
  return (db.notifications ?? [])
    .filter((n) => n.userId === user.id && (!unreadOnly || !n.read))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function markNotificationRead(id, read = true) {
  const { user } = anySession();
  mutate((db) => { const n = db.notifications.find((x) => x.id === id && x.userId === user.id); if (n) n.read = read; });
}

export async function markAllNotificationsRead() {
  const { user } = anySession();
  mutate((db) => db.notifications.forEach((n) => { if (n.userId === user.id) n.read = true; }));
}

export async function deleteNotification(id) {
  const { user } = anySession();
  mutate((db) => { db.notifications = db.notifications.filter((n) => !(n.id === id && n.userId === user.id)); });
}

export async function clearNotifications() {
  const { user } = anySession();
  mutate((db) => { db.notifications = db.notifications.filter((n) => n.userId !== user.id); });
}

/**
 * Sends a notification from any page (for teammates' features).
 * Example: emitNotification({ type: 'ticket_status', title: 'Ticket closed', userIds: ['u_lena'] })
 */
export async function emitNotification(options) {
  anySession();
  if (!NOTIFICATION_TYPES[options.type]) fail(`Unknown notification type "${options.type}".`);
  return mutate((db) => pushNotifications(db, options));
}

/** Simulated contact form on the public website. Saved locally and shown to super admins. */
export async function submitContactMessage({ name, email, company, message }) {
  if (!clean(name)) fail('Enter your name.');
  if (!isEmail(clean(email))) fail('Enter a valid email.');
  if (clean(message).length < 10) fail('Write a message of at least 10 characters.');
  mutate((db) => {
    db.contactMessages ??= [];
    db.contactMessages.push({ id: uid('msg'), name: clean(name), email: clean(email), company: clean(company), message: clean(message), createdAt: now() });
    notifyEvents.platform(db, `Contact form: ${clean(name)}`, clean(message).slice(0, 120));
  });
}

/* ───────────────────────── Dashboard ───────────────────────── */

export async function getDashboard() {
  const { db, company } = session();
  const tickets = db.tickets.filter((t) => t.companyId === company.id);
  const count = (fn) => tickets.filter(fn).length;
  const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x.getTime(); };
  const today = startOfDay(Date.now());

  const days = Array.from({ length: 7 }, (_, i) => {
    const start = today - (6 - i) * DAY;
    return {
      date: new Date(start).toISOString(),
      created: count((t) => startOfDay(t.createdAt) === start),
    };
  });

  // Average time from a ticket's first customer message to the first public agent reply.
  const responseTimes = tickets.map((t) => {
    const msgs = db.messages.filter((m) => m.ticketId === t.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const first = msgs.find((m) => m.authorType === 'customer');
    const reply = msgs.find((m) => m.authorType === 'agent' && !m.internal && first && m.createdAt >= first.createdAt);
    return first && reply ? new Date(reply.createdAt) - new Date(first.createdAt) : null;
  }).filter((x) => x !== null);
  const avgFirstResponseMs = responseTimes.length ? responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length : null;

  const recent = [...tickets].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 6)
    .map((t) => decorateTicket(db, t));

  return {
    open: count((t) => t.status === 'open'),
    pending: count((t) => t.status === 'pending'),
    urgent: count((t) => t.status !== 'resolved' && t.status !== 'closed' && t.priority === 'urgent'),
    unassigned: count((t) => (t.status === 'open' || t.status === 'pending') && !t.assigneeId),
    solved: count((t) => t.status === 'resolved' || t.status === 'closed'),
    avgFirstResponseMs,
    days,
    recent,
  };
}

/* ───────────────────────── Tickets ───────────────────────── */

function decorateTicket(db, t) {
  const customer = db.customers.find((c) => c.id === t.customerId);
  const assignee = db.users.find((u) => u.id === t.assigneeId);
  return { ...t, customer, assignee: publicUser(assignee) };
}

export async function listTickets({ status = 'all', priority = 'all', assignee = 'all', q = '' } = {}) {
  const { db, user, company } = session();
  const query = clean(q).toLowerCase();
  return db.tickets
    .filter((t) => t.companyId === company.id)
    .filter((t) => {
      if (status === 'active') return t.status === 'open' || t.status === 'pending';
      return status === 'all' || t.status === status;
    })
    .filter((t) => priority === 'all' || t.priority === priority)
    .filter((t) => assignee === 'all' || (assignee === 'me' ? t.assigneeId === user.id : assignee === 'none' ? !t.assigneeId : t.assigneeId === assignee))
    .map((t) => decorateTicket(db, t))
    .filter((t) => !query
      || t.subject.toLowerCase().includes(query)
      || String(t.number).includes(query)
      || t.customer?.name.toLowerCase().includes(query)
      || t.customer?.email.toLowerCase().includes(query)
      || t.tags.some((tag) => tag.includes(query)))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getTicket(id) {
  const { db, company } = session();
  const t = db.tickets.find((x) => x.id === id && x.companyId === company.id);
  if (!t) fail('This ticket does not exist.');
  const messages = db.messages
    .filter((m) => m.ticketId === id)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((m) => ({
      ...m,
      author: m.authorType === 'customer'
        ? db.customers.find((c) => c.id === m.authorId)
        : publicUser(db.users.find((u) => u.id === m.authorId)),
    }));
  const otherTickets = db.tickets
    .filter((x) => x.customerId === t.customerId && x.id !== t.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 5);
  return { ticket: decorateTicket(db, t), messages, otherTickets };
}

function findOrCreateCustomer(db, companyId, name, email) {
  const lower = clean(email).toLowerCase();
  let customer = db.customers.find((c) => c.companyId === companyId && c.email.toLowerCase() === lower);
  if (!customer) {
    customer = { id: uid('c'), companyId, name: clean(name) || lower.split('@')[0], email: clean(email), org: '', createdAt: now() };
    db.customers.push(customer);
  }
  return customer;
}

export async function createTicket({ subject, body, customerName, customerEmail, priority = 'medium', assigneeId = null, tags = [] }) {
  const { user, company } = session();
  if (!clean(subject)) fail('Add a subject.');
  if (!clean(body)) fail('Describe the request.');
  if (!isEmail(clean(customerEmail))) fail('Enter the customer\'s email.');
  return mutate((db) => {
    const co = db.companies.find((c) => c.id === company.id);
    const customer = findOrCreateCustomer(db, co.id, customerName, customerEmail);
    const ticket = {
      id: uid('t'), companyId: co.id, number: co.nextTicketNumber++, subject: clean(subject), status: 'open', priority,
      customerId: customer.id, assigneeId: assigneeId || null, channel: 'email', tags,
      createdAt: now(), updatedAt: now(),
    };
    db.tickets.push(ticket);
    db.messages.push({ id: uid('m'), ticketId: ticket.id, authorType: 'customer', authorId: customer.id, body: clean(body), internal: false, createdAt: now() });
    notifyEvents.newTicket(db, ticket, user.id);
    notifyEvents.ticketAssigned(db, ticket, user.id);
    return ticket;
  });
}

export async function updateTicket(id, patch) {
  const { user, company } = session();
  const allowed = ['status', 'priority', 'assigneeId', 'tags', 'subject'];
  return mutate((db) => {
    const t = db.tickets.find((x) => x.id === id && x.companyId === company.id);
    if (!t) fail('This ticket does not exist.');
    const before = { status: t.status, assigneeId: t.assigneeId };
    for (const key of allowed) if (key in patch) t[key] = patch[key];
    t.updatedAt = now();
    if (t.assigneeId && t.assigneeId !== before.assigneeId) notifyEvents.ticketAssigned(db, t, user.id);
    if (t.status !== before.status) notifyEvents.statusChanged(db, t);
    return t;
  });
}

export async function replyToTicket(id, { body, internal = false, status }) {
  const { user, company } = session();
  if (!clean(body)) fail('Write a message first.');
  return mutate((db) => {
    const t = db.tickets.find((x) => x.id === id && x.companyId === company.id);
    if (!t) fail('This ticket does not exist.');
    db.messages.push({ id: uid('m'), ticketId: id, authorType: 'agent', authorId: user.id, body: clean(body), internal, createdAt: now() });
    const oldStatus = t.status;
    if (status) t.status = status;
    else if (!internal && t.status === 'open') t.status = 'pending';
    if (!t.assigneeId && !internal) t.assigneeId = user.id;
    t.updatedAt = now();
    if (!internal) notifyEvents.agentReplied(db, t);
    if (t.status !== oldStatus && ['resolved', 'closed'].includes(t.status)) notifyEvents.statusChanged(db, t);
    creditTicketExperience(db, t);
  });
}

export async function deleteTicket(id) {
  const { user, company } = session();
  requireRole(user, ['owner', 'admin']);
  mutate((db) => {
    db.tickets = db.tickets.filter((t) => !(t.id === id && t.companyId === company.id));
    db.messages = db.messages.filter((m) => m.ticketId !== id);
  });
}

/* ───────────────────────── Customers ───────────────────────── */

export async function listCustomers(q = '') {
  const { db, company } = session();
  const query = clean(q).toLowerCase();
  return db.customers
    .filter((c) => c.companyId === company.id)
    .filter((c) => !query || [c.name, c.email, c.org].some((v) => v?.toLowerCase().includes(query)))
    .map((c) => {
      const tickets = db.tickets.filter((t) => t.customerId === c.id);
      return {
        ...c,
        ticketCount: tickets.length,
        openCount: tickets.filter((t) => t.status === 'open' || t.status === 'pending').length,
        lastActivity: tickets.map((t) => t.updatedAt).sort().at(-1) ?? c.createdAt,
      };
    })
    .sort((a, b) => b.lastActivity.localeCompare(a.lastActivity));
}

export async function getCustomer(id) {
  const { db, company } = session();
  const c = db.customers.find((x) => x.id === id && x.companyId === company.id);
  if (!c) fail('This customer does not exist.');
  const tickets = db.tickets.filter((t) => t.customerId === id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return { customer: c, tickets };
}

export async function saveCustomer({ id, name, email, org }) {
  const { company } = session();
  if (!clean(name)) fail('Enter a name.');
  if (!isEmail(clean(email))) fail('Enter a valid email.');
  return mutate((db) => {
    const dupe = db.customers.find((c) => c.companyId === company.id && c.id !== id && c.email.toLowerCase() === clean(email).toLowerCase());
    if (dupe) fail('A customer with this email already exists.');
    if (id) {
      const c = db.customers.find((x) => x.id === id && x.companyId === company.id);
      if (!c) fail('This customer does not exist.');
      Object.assign(c, { name: clean(name), email: clean(email), org: clean(org) });
      return c;
    }
    const c = { id: uid('c'), companyId: company.id, name: clean(name), email: clean(email), org: clean(org), createdAt: now() };
    db.customers.push(c);
    return c;
  });
}

/* ───────────────────────── Team ───────────────────────── */

export async function listTeam() {
  const { db, company } = session();
  const plan = getPlan(company.plan);
  const members = db.users
    .filter((u) => u.companyId === company.id && u.status !== 'removed' && STAFF_ROLES.includes(u.role))
    .map((u) => ({
      ...publicUser(u),
      openTickets: db.tickets.filter((t) => t.assigneeId === u.id && (t.status === 'open' || t.status === 'pending')).length,
    }));
  return { members, seatsUsed: members.length, maxAgents: plan.maxAgents };
}

export async function inviteMember({ name, email, role }) {
  const { db, user, company } = session();
  requireRole(user, ['owner', 'admin']);
  if (!clean(name)) fail('Enter a name.');
  if (!isEmail(clean(email))) fail('Enter a valid email.');
  if (!['admin', 'agent'].includes(role)) fail('Pick a role.');
  const plan = getPlan(company.plan);
  if (seatsUsed(db, company.id) >= plan.maxAgents) fail(`Your ${plan.name} plan includes ${plan.maxAgents} agents. Upgrade to add more.`);

  // There is no email server yet, so the new member gets a temporary password to share.
  const tempPassword = Math.random().toString(36).slice(2, 10);
  const hash = await hashPassword(tempPassword);
  const member = mutate((db2) => {
    if (db2.users.some((u) => u.status !== 'removed' && u.email.toLowerCase() === clean(email).toLowerCase())) fail('Someone with this email already has an account.');
    const palette = ['#2f6f8f', '#6b5b95', '#3d7a5c', '#a0522d', '#5a6b7d'];
    const m = {
      id: uid('u'), companyId: company.id, name: clean(name), email: clean(email), password: hash, role, status: 'active',
      color: palette[db2.users.length % palette.length], prefs: defaultPrefs(), createdAt: now(),
    };
    db2.users.push(m);
    return m;
  });
  return { member: publicUser(member), tempPassword };
}

export async function updateMemberRole(id, role) {
  const { user, company } = session();
  requireRole(user, ['owner', 'admin']);
  if (!['admin', 'agent'].includes(role)) fail('Pick a role.');
  mutate((db) => {
    const m = db.users.find((u) => u.id === id && u.companyId === company.id);
    if (!m) fail('This member does not exist.');
    if (m.role === 'owner') fail('The owner\'s role cannot be changed.');
    m.role = role;
  });
}

export async function removeMember(id) {
  const { user, company } = session();
  requireRole(user, ['owner', 'admin']);
  if (id === user.id) fail('You cannot remove yourself.');
  mutate((db) => {
    const m = db.users.find((u) => u.id === id && u.companyId === company.id);
    if (!m) fail('This member does not exist.');
    if (m.role === 'owner') fail('The owner cannot be removed.');
    m.status = 'removed';
    db.tickets.forEach((t) => { if (t.assigneeId === id) t.assigneeId = null; });
  });
}

/* ───────────────────────── Knowledge base ───────────────────────── */

export async function listArticles() {
  const { db, company } = session();
  requireFeature(company, 'knowledgeBase');
  return db.articles
    .filter((a) => a.companyId === company.id)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getArticle(id) {
  const { db, company } = session();
  requireFeature(company, 'knowledgeBase');
  const a = db.articles.find((x) => x.id === id && x.companyId === company.id);
  if (!a) fail('This article does not exist.');
  return a;
}

export async function saveArticle({ id, title, category, body, status }) {
  const { user, company } = session();
  requireFeature(company, 'knowledgeBase');
  if (!clean(title)) fail('Add a title.');
  if (!clean(body)) fail('Write the article first.');
  return mutate((db) => {
    const fields = { title: clean(title), category: clean(category) || 'General', body: body.trim(), status: status === 'published' ? 'published' : 'draft', updatedAt: now() };
    if (id) {
      const a = db.articles.find((x) => x.id === id && x.companyId === company.id);
      if (!a) fail('This article does not exist.');
      Object.assign(a, fields);
      return a;
    }
    const a = { id: uid('a'), companyId: company.id, authorId: user.id, views: 0, ...fields };
    db.articles.push(a);
    return a;
  });
}

export async function deleteArticle(id) {
  const { company } = session();
  mutate((db) => { db.articles = db.articles.filter((a) => !(a.id === id && a.companyId === company.id)); });
}

/* ───────────────────────── Company settings ───────────────────────── */

export async function updateCompany({ name, slug, supportEmail, brandColor }) {
  const { user, company } = session();
  requireRole(user, ['owner', 'admin']);
  if (!clean(name)) fail('Enter a company name.');
  const s = slugify(slug);
  if (s.length < 2) fail('The help center address needs at least 2 characters.');
  if (!isEmail(clean(supportEmail))) fail('Enter a valid support email.');
  if (brandColor !== company.brandColor && company.plan !== 'business') fail('A custom help center color is part of the Business plan.');
  mutate((db) => {
    if (db.companies.some((c) => c.id !== company.id && c.slug === s)) fail('That help center address is taken.');
    Object.assign(db.companies.find((c) => c.id === company.id), { name: clean(name), slug: s, supportEmail: clean(supportEmail), brandColor });
  });
}

/* ───────────────────────── Billing ───────────────────────── */

export async function getBilling() {
  const { db, company } = session();
  const seats = seatsUsed(db, company.id);
  return {
    company,
    seats,
    nextAmount: periodTotal(company.plan, company.cycle, seats),
    invoices: db.invoices.filter((i) => i.companyId === company.id).sort((a, b) => b.date.localeCompare(a.date)),
  };
}

export async function changePlan(planId, cycle) {
  const { db, user, company } = session();
  requireRole(user, ['owner']);
  const plan = getPlan(planId);
  if (seatsUsed(db, company.id) > plan.maxAgents) fail(`You have ${seatsUsed(db, company.id)} members. ${plan.name} allows ${plan.maxAgents}. Remove members first.`);
  mutate((db2) => {
    const co = Object.assign(db2.companies.find((c) => c.id === company.id), { plan: plan.id, cycle: cycle === 'annual' ? 'annual' : 'monthly' });
    notifyEvents.subscriptionChanged(db2, co, `Plan changed to ${plan.name}`, `Billed ${co.cycle === 'annual' ? 'yearly' : 'monthly'}.`);
    notifyEvents.platform(db2, `${co.name} changed plan`, `Now on ${plan.name}.`);
  });
}

export async function updateCard(card) {
  const { user, company } = session();
  requireRole(user, ['owner']);
  const saved = validateCard(card);
  mutate((db) => { db.companies.find((c) => c.id === company.id).card = saved; });
}

/** Ends the trial (or reactivates a canceled plan) and charges the saved card. Demo only: no real charge. */
export async function payNow() {
  const { user, company } = session();
  requireRole(user, ['owner']);
  if (!company.card) fail('Add a card first.');
  return mutate((db) => {
    const co = db.companies.find((c) => c.id === company.id);
    const amount = periodTotal(co.plan, co.cycle, seatsUsed(db, co.id));
    const invoice = createInvoice(db, co, amount);
    co.status = 'active';
    const months = co.cycle === 'annual' ? 12 : 1;
    const end = new Date();
    end.setMonth(end.getMonth() + months);
    co.currentPeriodEnd = end.toISOString();
    notifyEvents.subscriptionChanged(db, co, 'Payment received', `Invoice ${invoice.number} was paid.`);
    return invoice;
  });
}

export async function cancelSubscription() {
  const { user, company } = session();
  requireRole(user, ['owner']);
  mutate((db) => {
    const co = db.companies.find((c) => c.id === company.id);
    co.status = 'canceled';
    notifyEvents.subscriptionChanged(db, co, 'Subscription canceled', 'Access continues until the end of the period.');
    notifyEvents.platform(db, `${co.name} canceled`, 'Subscription canceled by the owner.');
  });
}

export async function resumeSubscription() {
  const { user, company } = session();
  requireRole(user, ['owner']);
  if (new Date(company.currentPeriodEnd) < new Date()) return payNow();
  mutate((db) => {
    const co = db.companies.find((c) => c.id === company.id);
    co.status = new Date(co.trialEndsAt) > new Date() && !db.invoices.some((i) => i.companyId === co.id) ? 'trialing' : 'active';
  });
}

/* ───────────────────────── Public help center ───────────────────────── */

function companyBySlug(db, slug) {
  const c = db.companies.find((x) => x.slug === slug);
  if (!c) fail('This help center does not exist.');
  return c;
}

export async function getHelpCenter(slug, q = '') {
  const db = readDb();
  const c = companyBySlug(db, slug);
  const query = clean(q).toLowerCase();
  const articles = planAllows(c.plan, 'knowledgeBase')
    ? db.articles
      .filter((a) => a.companyId === c.id && a.status === 'published')
      .filter((a) => !query || a.title.toLowerCase().includes(query) || a.body.toLowerCase().includes(query))
      .sort((a, b) => b.views - a.views)
    : [];
  return {
    company: { name: c.name, slug: c.slug, brandColor: c.brandColor, supportEmail: c.supportEmail },
    hasKnowledgeBase: planAllows(c.plan, 'knowledgeBase'),
    articles,
  };
}

export async function getHelpArticle(slug, id) {
  return mutate((db) => {
    const c = companyBySlug(db, slug);
    const a = db.articles.find((x) => x.id === id && x.companyId === c.id && x.status === 'published');
    if (!a || !planAllows(c.plan, 'knowledgeBase')) fail('This article does not exist.');
    a.views += 1;
    return { ...a };
  });
}

export async function submitHelpRequest(slug, { name, email, subject, body }) {
  if (!clean(name)) fail('Enter your name.');
  if (!isEmail(clean(email))) fail('Enter a valid email so we can reply.');
  if (!clean(subject)) fail('Add a subject.');
  if (!clean(body)) fail('Tell us how we can help.');
  const created = mutate((db) => {
    const c = companyBySlug(db, slug);
    const customer = findOrCreateCustomer(db, c.id, name, email);
    const ticket = {
      id: uid('t'), companyId: c.id, number: c.nextTicketNumber++, subject: clean(subject), status: 'open', priority: 'medium',
      customerId: customer.id, assigneeId: null, channel: 'portal', tags: [], createdAt: now(), updatedAt: now(),
    };
    db.tickets.push(ticket);
    db.messages.push({ id: uid('m'), ticketId: ticket.id, authorType: 'customer', authorId: customer.id, body: clean(body), internal: false, createdAt: now() });
    notifyEvents.newTicket(db, ticket);
    return ticket;
  });
  await routeTicketWithAI(created.id, `${created.subject}\n${clean(body)}`);
  return { number: created.number };
}

/** A customer checks their own request with its number and their email. Internal notes are never returned. */
export async function lookupHelpRequest(slug, number, email) {
  const db = readDb();
  const c = companyBySlug(db, slug);
  const t = db.tickets.find((x) => x.companyId === c.id && String(x.number) === clean(number).replace('#', ''));
  const customer = t && db.customers.find((x) => x.id === t.customerId);
  if (!t || customer.email.toLowerCase() !== clean(email).toLowerCase()) fail('We could not find a request with that number and email.');
  const messages = db.messages
    .filter((m) => m.ticketId === t.id && !m.internal)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((m) => ({
      id: m.id,
      body: m.body,
      createdAt: m.createdAt,
      fromCustomer: m.authorType === 'customer',
      authorName: m.authorType === 'customer' ? customer.name : (db.users.find((u) => u.id === m.authorId)?.name ?? 'Support'),
    }));
  return { number: t.number, subject: t.subject, status: t.status, createdAt: t.createdAt, messages };
}

export async function replyToHelpRequest(slug, number, email, body) {
  if (!clean(body)) fail('Write a message first.');
  await lookupHelpRequest(slug, number, email);
  mutate((db) => {
    const c = companyBySlug(db, slug);
    const t = db.tickets.find((x) => x.companyId === c.id && String(x.number) === clean(number).replace('#', ''));
    db.messages.push({ id: uid('m'), ticketId: t.id, authorType: 'customer', authorId: t.customerId, body: clean(body), internal: false, createdAt: now() });
    t.status = 'open';
    t.updatedAt = now();
    notifyEvents.customerReplied(db, t);
  });
}
