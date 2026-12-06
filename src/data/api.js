// The app's API. Every function is async and behaves like a call to a backend:
// it checks who is logged in, only touches that user's company, and throws
// ApiError with a readable message when something is wrong.
// To move to a real server, replace the bodies of these functions with fetch() calls.

import {
  readDb, mutate, uid, hashPassword, getSessionUserId, setSessionUserId,
} from './store.js';
import { getPlan, planAllows, periodTotal, TRIAL_DAYS } from './plans.js';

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

/** The logged-in user and their company, or an error. */
function session(db = readDb()) {
  const user = db.users.find((u) => u.id === getSessionUserId() && u.status === 'active');
  if (!user) fail('Please log in again.');
  const company = db.companies.find((c) => c.id === user.companyId);
  return { db, user, company };
}

function requireRole(user, roles) {
  if (!roles.includes(user.role)) fail('You do not have permission to do that.');
}

function requireFeature(company, feature) {
  if (!planAllows(company.plan, feature)) fail(`Your ${getPlan(company.plan).name} plan does not include this feature. Upgrade on the Billing page.`);
}

function seatsUsed(db, companyId) {
  return db.users.filter((u) => u.companyId === companyId && u.status !== 'removed').length;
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
      createdAt: now(),
    };
    db.companies.push(company);
    db.users.push(owner);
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
  const { user } = session();
  if ((await hashPassword(current)) !== user.password) fail('Your current password is not correct.');
  if (String(next ?? '').length < 8) fail('Use a new password with at least 8 characters.');
  const hash = await hashPassword(next);
  mutate((db) => { db.users.find((u) => u.id === user.id).password = hash; });
}

export async function updateProfile({ name, email }) {
  const { user } = session();
  if (!clean(name)) fail('Enter your name.');
  if (!isEmail(clean(email))) fail('Enter a valid email.');
  mutate((db) => {
    if (db.users.some((u) => u.id !== user.id && u.status !== 'removed' && u.email.toLowerCase() === clean(email).toLowerCase())) fail('Another account uses this email.');
    Object.assign(db.users.find((u) => u.id === user.id), { name: clean(name), email: clean(email) });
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
  const { company } = session();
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
    return ticket;
  });
}

export async function updateTicket(id, patch) {
  const { company } = session();
  const allowed = ['status', 'priority', 'assigneeId', 'tags', 'subject'];
  return mutate((db) => {
    const t = db.tickets.find((x) => x.id === id && x.companyId === company.id);
    if (!t) fail('This ticket does not exist.');
    for (const key of allowed) if (key in patch) t[key] = patch[key];
    t.updatedAt = now();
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
    if (status) t.status = status;
    else if (!internal && t.status === 'open') t.status = 'pending';
    if (!t.assigneeId && !internal) t.assigneeId = user.id;
    t.updatedAt = now();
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
    .filter((u) => u.companyId === company.id && u.status !== 'removed')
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
      color: palette[db2.users.length % palette.length], createdAt: now(),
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
  mutate((db2) => Object.assign(db2.companies.find((c) => c.id === company.id), { plan: plan.id, cycle: cycle === 'annual' ? 'annual' : 'monthly' }));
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
    return invoice;
  });
}

export async function cancelSubscription() {
  const { user, company } = session();
  requireRole(user, ['owner']);
  mutate((db) => { db.companies.find((c) => c.id === company.id).status = 'canceled'; });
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
  return mutate((db) => {
    const c = companyBySlug(db, slug);
    const customer = findOrCreateCustomer(db, c.id, name, email);
    const ticket = {
      id: uid('t'), companyId: c.id, number: c.nextTicketNumber++, subject: clean(subject), status: 'open', priority: 'medium',
      customerId: customer.id, assigneeId: null, channel: 'portal', tags: [], createdAt: now(), updatedAt: now(),
    };
    db.tickets.push(ticket);
    db.messages.push({ id: uid('m'), ticketId: ticket.id, authorType: 'customer', authorId: customer.id, body: clean(body), internal: false, createdAt: now() });
    return { number: ticket.number };
  });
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
  });
}
