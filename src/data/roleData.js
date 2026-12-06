// Shared demo data and helpers for the 4 role areas:
// Super admin, Company admin, Support agent and Customer.
//
// seed.js builds one company (Acme Cloud). The first time this file runs it ADDS
// to that same data (more companies, platform staff, plans, ratings, older tickets),
// so all 4 roles look at one shared set of companies, agents, customers and tickets.
// Nothing from seed.js is removed or renamed.
//
// The role API files (platformApi.js, companyApi.js, agentApi.js, customerApi.js)
// use the helpers below. Pages never touch the storage directly.

import { readDb, mutate, uid, getSessionUserId, setSessionUserId } from './store.js';
import { ApiError } from './api.js';
import { PLANS } from './plans.js';
import { ROLES, STAFF_ROLES, dashboardPath } from './roles.js';

const DAY = 86_400_000;
const HOUR = 3_600_000;
// Version 2: works with the shared login (roles.js): the Super Admin and Customer
// sign in as normal users, and ratings live on the ticket (ticket.rating).
const ROLE_DATA_VERSION = 2;

/* ───────────────────────── Small helpers ───────────────────────── */

export const fail = (msg) => { throw new ApiError(msg); };
export const now = () => new Date().toISOString();
export const clean = (s) => String(s ?? '').trim();
export const isEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean(s));
export const average = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);
export const byNewest = (key) => (a, b) => String(b[key]).localeCompare(String(a[key]));

export const TICKET_STATUSES = ['open', 'pending', 'resolved', 'closed'];
export const TICKET_PRIORITIES = ['low', 'medium', 'high', 'urgent'];
export const TICKET_CATEGORIES = ['General', 'Account', 'Billing', 'Technical', 'Feature request'];
export const LANGUAGES = [
  ['en', 'English'],
  ['tr', 'Türkçe'],
  ['ar', 'العربية'],
  ['de', 'Deutsch'],
];
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_FILES = 5;

export function publicUser(u) {
  if (!u) return null;
  const { password, ...rest } = u;
  return rest;
}

export function slugify(name) {
  return clean(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'company';
}

export function findPlan(db, id) {
  return db.plans?.find((p) => p.id === id) ?? { id, name: id, price: 0, maxAgents: null, features: [] };
}

/** Active, Trial or Suspended, as the Super admin sees a company. */
export function companyStatus(company) {
  if (company.suspended) return 'suspended';
  if (company.status === 'trialing') return 'trial';
  return 'active';
}

/** Members who take a seat: everyone except removed and deactivated people. */
export function seatsUsed(db, companyId) {
  return db.users.filter((u) => u.companyId === companyId && STAFF_ROLES.includes(u.role) && (u.status === 'active' || u.status === 'invited')).length;
}

/** Company staff only (owner, admin, agent). Customer logins are users too, but never team members. */
export const isTeamMember = (u) => STAFF_ROLES.includes(u.role);

/** Time from the customer's first message to the first public team reply. */
export function firstResponseMs(db, ticket) {
  const msgs = db.messages
    .filter((m) => m.ticketId === ticket.id)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const first = msgs.find((m) => m.authorType === 'customer');
  const reply = msgs.find((m) => m.authorType === 'agent' && !m.internal && first && m.createdAt >= first.createdAt);
  return first && reply ? new Date(reply.createdAt) - new Date(first.createdAt) : null;
}

/** Checks a list of demo attachments. Only the name and size are kept. Nothing is uploaded. */
export function cleanAttachments(list) {
  if (!Array.isArray(list) || list.length === 0) return [];
  if (list.length > MAX_FILES) fail(`You can attach up to ${MAX_FILES} files.`);
  return list.map((f) => {
    const name = clean(f?.name).slice(0, 120);
    const size = Number(f?.size) || 0;
    if (!name) fail('One of the files has no name.');
    if (size > MAX_FILE_BYTES) fail(`"${name}" is larger than 10 MB.`);
    return { id: uid('f'), name, size };
  });
}

/** A ticket with its customer, assignee and category filled in. */
export function decorateTicket(db, t) {
  return {
    ...t,
    category: t.category ?? 'General',
    customer: db.customers.find((c) => c.id === t.customerId) ?? null,
    assignee: publicUser(db.users.find((u) => u.id === t.assigneeId)),
  };
}

/**
 * The conversation of a ticket, oldest first.
 * The customer view NEVER includes internal notes.
 */
export function ticketThread(db, ticketId, { includeNotes }) {
  return db.messages
    .filter((m) => m.ticketId === ticketId && (includeNotes || !m.internal))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((m) => {
      const fromCustomer = m.authorType === 'customer';
      const author = fromCustomer
        ? db.customers.find((c) => c.id === m.authorId)
        : db.users.find((u) => u.id === m.authorId);
      return {
        id: m.id,
        body: m.body,
        internal: Boolean(m.internal),
        fromCustomer,
        authorName: author?.name ?? (fromCustomer ? 'Customer' : 'Support team'),
        authorColor: fromCustomer ? '#5a6b7d' : author?.color,
        attachments: m.attachments ?? [],
        createdAt: m.createdAt,
      };
    });
}

/* ───────────────────────── Sessions for each role ───────────────────────── */
// All 4 roles use the one shared login from api.js / auth.jsx (one session key in store.js).
// The logged-in user's role (roles.js) decides what they may call.

function sessionUser(db) {
  return db.users.find((u) => u.id === getSessionUserId() && u.status === 'active') ?? null;
}

/** The Super Admin. `staff` is their row in the Deskora staff list (Platform users page). */
export function platformSession() {
  ensureRoleData();
  const db = readDb();
  const user = sessionUser(db);
  if (!user || user.role !== ROLES.SUPER_ADMIN) fail('Only the Super Admin can do that. Please log in again.');
  const staff = db.platformStaff.find((s) => s.id === user.id) ?? { id: user.id, name: user.name, email: user.email, role: 'superadmin', status: 'active', color: user.color };
  if (staff.status !== 'active') fail('Your Deskora staff account is disabled.');
  return { db, staff: { ...staff, name: user.name, email: user.email, color: user.color }, user };
}

/** A company member. By default company staff only (owner, admin, agent), never customers. */
export function memberSession(roles = STAFF_ROLES) {
  ensureRoleData();
  const db = readDb();
  const user = sessionUser(db);
  if (!user) fail('Please log in again.');
  if (!roles.includes(user.role)) fail('You do not have permission to do that.');
  const company = db.companies.find((c) => c.id === user.companyId);
  if (!company) fail('Your company workspace was not found.');
  return { db, user, company };
}

/** A customer login. `customer` is the customer record their tickets belong to. */
export function customerSession() {
  ensureRoleData();
  const db = readDb();
  const user = sessionUser(db);
  if (!user || user.role !== ROLES.CUSTOMER) fail('Please log in with a customer account.');
  const customer = db.customers.find((c) => c.id === user.customerId && c.companyId === user.companyId);
  if (!customer) fail('Your customer profile was not found.');
  const company = db.companies.find((c) => c.id === customer.companyId);
  return { db, user, customer, company };
}

/* ───────────────────────── Demo role picker ───────────────────────── */

// The same 4 demo people as the login page (seed.js DEMO_ACCOUNTS).
export const DEMO_ROLES = [
  { key: 'superadmin', id: 'u_super', label: 'Super admin', text: 'Runs the whole Deskora platform: companies, plans, users, payments.' },
  { key: 'companyAdmin', id: 'u_maya', label: 'Company admin', text: 'Manages the Acme Cloud workspace: tickets, team, customers, billing.' },
  { key: 'agent', id: 'u_lena', label: 'Support agent', text: 'Answers the tickets assigned to them at Acme Cloud.' },
  { key: 'customer', id: 'u_cust_jordan', label: 'Customer', text: 'Asks Acme Cloud for help and follows their tickets.' },
];

/** Signs in as one of the demo people without a password. Demo only. */
export async function enterDemoRole(key) {
  ensureRoleData();
  const role = DEMO_ROLES.find((r) => r.key === key);
  if (!role) fail('Unknown role.');
  const user = readDb().users.find((u) => u.id === role.id && u.status === 'active');
  if (!user) fail('This demo person no longer exists or is disabled. Reset the demo data from your profile page and try again.');
  setSessionUserId(user.id);
  return dashboardPath(user.role);
}

export async function getDemoPeople() {
  ensureRoleData();
  const db = readDb();
  return DEMO_ROLES.map((r) => {
    const person = db.users.find((u) => u.id === r.id);
    const company = person?.companyId ? db.companies.find((c) => c.id === person.companyId) : null;
    return { ...r, home: person ? dashboardPath(person.role) : '/login', name: person?.name ?? 'Missing', email: person?.email ?? '', company: company?.name ?? 'Deskora' };
  });
}

/* ───────────────────────── Extra demo data ───────────────────────── */

/** Adds the extra demo data once. Safe to call many times. */
export function ensureRoleData() {
  const db = readDb();
  if (!db || db.roleDataVersion === ROLE_DATA_VERSION) return;
  mutate((d) => {
    if (d.roleDataVersion !== ROLE_DATA_VERSION) extendDemoData(d);
  });
}

function categoryFromTags(tags = []) {
  if (tags.includes('billing')) return 'Billing';
  if (tags.includes('login') || tags.includes('account')) return 'Account';
  if (tags.includes('feature-request')) return 'Feature request';
  if (tags.some((t) => ['api', 'bug', 'export', 'import', 'mobile'].includes(t))) return 'Technical';
  return 'General';
}

function extendDemoData(db) {
  const t0 = Date.now();
  const iso = (msAgo) => new Date(t0 - msAgo).toISOString();
  const monthStart = (monthsAgo) => {
    const d = new Date(t0);
    const start = new Date(d.getFullYear(), d.getMonth() - monthsAgo, 1, 9, 0, 0);
    return new Date(Math.min(start.getTime(), t0 - 60_000)).toISOString();
  };

  // Plans the Super admin manages. Prices are in Turkish lira, per agent, per month.
  db.plans ??= PLANS.map((p) => ({
    id: p.id,
    name: p.name,
    price: p.price,
    maxAgents: Number.isFinite(p.maxAgents) ? p.maxAgents : null,
    features: p.highlights.filter((h) => !/agents$/i.test(h)),
    createdAt: iso(400 * DAY),
  }));

  // Deskora's own staff (they are not part of any company).
  db.platformStaff ??= [
    { id: 'ps_selin', name: 'Selin Arslan', email: 'selin@deskora.app', role: 'superadmin', status: 'active', color: '#7c3aed', createdAt: iso(420 * DAY) },
    { id: 'ps_emre', name: 'Emre Yıldız', email: 'emre@deskora.app', role: 'support', status: 'active', color: '#2f6f8f', createdAt: iso(300 * DAY) },
    { id: 'ps_zeynep', name: 'Zeynep Kaya', email: 'zeynep@deskora.app', role: 'billing', status: 'disabled', color: '#a0522d', createdAt: iso(200 * DAY) },
  ];
  // The Super Admin who logs in (seed.js u_super) is Deskora staff too.
  const superUser = db.users.find((u) => u.id === 'u_super');
  if (superUser && !db.platformStaff.some((s) => s.id === superUser.id)) {
    db.platformStaff.unshift({ id: superUser.id, name: superUser.name, email: superUser.email, role: 'superadmin', status: 'active', color: superUser.color ?? '#7c3aed', createdAt: superUser.createdAt });
  }
  db.platformSettings ??= { name: 'Deskora', supportEmail: 'help@deskora.app', language: 'en' };
  db.planRequests ??= [];

  // Every ticket gets a category (used by the customer ticket form and filters).
  db.tickets.forEach((t) => { t.category ??= categoryFromTags(t.tags); });

  const acme = db.companies.find((c) => c.id === 'co_acme');
  if (acme) extendAcme(db, acme, iso);

  addOtherCompanies(db, t0, iso, monthStart);
  db.roleDataVersion = ROLE_DATA_VERSION;
}

function extendAcme(db, acme, iso) {
  acme.language ??= 'en';
  acme.workingHours ??= { days: 'mon-fri', start: '09:00', end: '18:00' };
  acme.logo ??= null;

  // Two more people on the Acme team: one agent and one deactivated agent.
  const extraUsers = [
    { id: 'u_deniz', name: 'Deniz Aydın', email: 'deniz@acmecloud.example', role: 'agent', status: 'active', color: '#3d7a5c' },
    { id: 'u_tom', name: 'Tom Becker', email: 'tom@acmecloud.example', role: 'agent', status: 'disabled', color: '#5a6b7d' },
  ];
  extraUsers.forEach((u) => {
    if (!db.users.some((x) => x.id === u.id)) db.users.push({ ...u, companyId: acme.id, password: null, createdAt: iso(35 * DAY) });
  });

  // Ratings on tickets that were already solved.
  const ratings = { t_4: [5, 'Quick and clear answer, thanks!'], t_10: [4, 'Fixed, but it took a few days.'], t_14: [5, ''] };
  Object.entries(ratings).forEach(([id, [score, comment]]) => {
    const t = db.tickets.find((x) => x.id === id);
    if (t && !t.rating) t.rating = { score, comment, createdAt: t.updatedAt };
  });

  // A file on the first customer message of ticket #1001, to show attachments.
  const firstMsg = db.messages.find((m) => m.id === 'm_1_1');
  if (firstMsg && !firstMsg.attachments) firstMsg.attachments = [{ id: 'f_demo1', name: 'login-error.png', size: 186_420 }];

  const customers = db.customers.filter((c) => c.companyId === acme.id);
  if (!customers.length) return;
  const agents = ['u_lena', 'u_omar', 'u_deniz', 'u_maya'].filter((id) => db.users.some((u) => u.id === id));

  // A recently solved ticket for the demo customer (Jordan) that is not rated yet.
  const jordan = db.customers.find((c) => c.id === 'c_1');
  if (jordan && !db.tickets.some((t) => t.id === 't_j1')) {
    db.tickets.push({
      id: 't_j1', companyId: acme.id, number: acme.nextTicketNumber++, subject: 'How do I turn on two-step verification?',
      status: 'resolved', priority: 'low', category: 'Account', customerId: jordan.id, assigneeId: 'u_lena',
      channel: 'portal', tags: ['account'], createdAt: iso(30 * HOUR), updatedAt: iso(22 * HOUR), resolvedAt: iso(22 * HOUR),
    });
    db.messages.push(
      { id: 'm_j1_1', ticketId: 't_j1', authorType: 'customer', authorId: jordan.id, internal: false, createdAt: iso(30 * HOUR), body: 'Our security team wants two-step verification on for everyone. Where do I switch it on?' },
      { id: 'm_j1_2', ticketId: 't_j1', authorType: 'agent', authorId: 'u_lena', internal: false, createdAt: iso(28 * HOUR), body: 'Hi Jordan! Go to Settings → Security and turn on "Require two-step verification". I attached a short guide with screenshots.', attachments: [{ id: 'f_demo2', name: '2fa-setup-guide.pdf', size: 245_760 }] },
      { id: 'm_j1_3', ticketId: 't_j1', authorType: 'agent', authorId: 'u_lena', internal: true, createdAt: iso(27 * HOUR), body: 'Customer is on the Business tier of their own product, they may ask about SSO next.' },
      { id: 'm_j1_4', ticketId: 't_j1', authorType: 'customer', authorId: jordan.id, internal: false, createdAt: iso(23 * HOUR), body: 'Found it, it is on now. Thank you!' },
    );
  }

  // Older solved tickets from the last ~10 weeks, so reports have history.
  const history = [
    'Password reset email not arriving', 'Question about seat pricing', 'Dashboard loads slowly', 'Add a teammate to our workspace',
    'Webhook signature does not match', 'Change billing email', 'Export takes too long', 'SSO setup question',
    'Wrong time zone in reports', 'Cancel extra seat', 'API key rotated by mistake', 'Feature idea: saved filters',
    'Cannot upload a CSV file', 'Receipt for last payment', 'Account locked after many tries', 'Integration with our CRM',
    'Duplicate customers after import', 'Language of emails', 'Mobile app login loop', 'Refund for unused seat',
    'Report shows zero tickets', 'Two workspaces, one login?', 'Search does not find old tickets', 'Help center logo is blurry',
  ];
  const categories = ['Account', 'Billing', 'Technical', 'Account', 'Technical', 'Billing', 'Technical', 'Account', 'Technical', 'Billing', 'Technical', 'Feature request'];
  const priorities = ['medium', 'low', 'high', 'low', 'high', 'low', 'medium', 'medium', 'low', 'low', 'urgent', 'low'];
  const responseHours = [0.4, 1.2, 2.5, 0.8, 3.5, 1.6, 5, 0.6, 2.1, 1, 0.3, 4];
  const scores = [5, 4, 5, 3, 5, 4, 2, 5, 4, 5];
  history.forEach((subject, i) => {
    const id = `t_h${i + 1}`;
    if (db.tickets.some((t) => t.id === id)) return;
    const ageMs = (8 + i * 2.8) * DAY + (i % 5) * 3 * HOUR;
    const replyMs = ageMs - responseHours[i % responseHours.length] * HOUR;
    const doneMs = replyMs - (6 + (i % 4) * 5) * HOUR;
    const customer = customers[i % customers.length];
    const assigneeId = agents[i % agents.length];
    db.tickets.push({
      id, companyId: acme.id, number: 975 + i, subject,
      status: i % 5 === 0 ? 'closed' : 'resolved',
      priority: priorities[i % priorities.length],
      category: categories[i % categories.length],
      customerId: customer.id, assigneeId, channel: ['email', 'portal', 'chat'][i % 3], tags: [],
      createdAt: iso(ageMs), updatedAt: iso(doneMs), resolvedAt: iso(doneMs),
      ...(i % 3 !== 2 ? { rating: { score: scores[i % scores.length], comment: '', createdAt: iso(doneMs - HOUR) } } : {}),
    });
    db.messages.push(
      { id: `m_h${i + 1}_1`, ticketId: id, authorType: 'customer', authorId: customer.id, internal: false, createdAt: iso(ageMs), body: `${subject}. Can you help?` },
      { id: `m_h${i + 1}_2`, ticketId: id, authorType: 'agent', authorId: assigneeId, internal: false, createdAt: iso(replyMs), body: 'Thanks for reaching out. Here is how to fix it. Let us know if anything is still unclear.' },
    );
  });
}

function addOtherCompanies(db, t0, iso, monthStart) {
  const specs = [
    {
      id: 'co_bosphorus', name: 'Bosphorus Tech', plan: 'business', status: 'active', joinedDays: 210, domain: 'bosphorustech.example',
      people: [['Can Öztürk', 'owner'], ['Elif Şahin', 'admin'], ['Burak Koç', 'agent'], ['Merve Aksoy', 'agent'], ['Kerem Polat', 'agent'], ['Seda Yurt', 'agent']],
      invoices: ['paid', 'paid', 'paid'],
    },
    {
      id: 'co_anatolia', name: 'Anatolia Travel', plan: 'growth', status: 'active', suspended: true, joinedDays: 130, domain: 'anatoliatravel.example',
      people: [['Hakan Erdem', 'owner'], ['Gizem Tan', 'agent'], ['Oğuz Er', 'agent']],
      invoices: ['failed', 'overdue', 'paid'],
    },
    {
      id: 'co_ege', name: 'Ege Foods', plan: 'starter', status: 'active', joinedDays: 90, domain: 'egefoods.example',
      people: [['Derya Uçar', 'owner'], ['Volkan Işık', 'agent']],
      invoices: ['overdue', 'paid', 'paid'],
    },
    {
      id: 'co_nova', name: 'Nova Market', plan: 'starter', status: 'trialing', joinedDays: 6, domain: 'novamarket.example',
      people: [['Ayşe Demir', 'owner'], ['Mert Can', 'agent']],
      invoices: [],
    },
    {
      id: 'co_kuzey', name: 'Kuzey Logistics', plan: 'growth', status: 'trialing', joinedDays: 10, domain: 'kuzeylogistics.example',
      people: [['Selim Bulut', 'owner'], ['Nazlı Ekinci', 'admin']],
      invoices: [],
    },
  ];
  const palette = ['#2f6f8f', '#6b5b95', '#3d7a5c', '#a0522d', '#5a6b7d', '#7c3aed'];
  const subjects = ['Order status not updating', 'Cannot add a new user', 'Invoice copy needed', 'Email notifications stopped', 'Report export question', 'Login page error'];
  let invoiceNo = 2401;

  specs.forEach((s) => {
    if (db.companies.some((c) => c.id === s.id)) return;
    const createdAt = iso(s.joinedDays * DAY);
    const trialEndsAt = new Date(t0 - s.joinedDays * DAY + 14 * DAY).toISOString();
    const nextMonth = new Date(new Date(t0).getFullYear(), new Date(t0).getMonth() + 1, 1, 9).toISOString();
    const company = {
      id: s.id, name: s.name, slug: slugify(s.name), supportEmail: `support@${s.domain}`, brandColor: '#7c3aed',
      plan: s.plan, cycle: 'monthly', status: s.status, suspended: Boolean(s.suspended),
      trialEndsAt, currentPeriodEnd: s.status === 'trialing' ? trialEndsAt : nextMonth,
      card: null, nextTicketNumber: 1001, createdAt, language: 'tr',
      workingHours: { days: 'mon-fri', start: '09:00', end: '18:00' }, logo: null,
    };
    db.companies.push(company);

    s.people.forEach(([name, role], i) => {
      const first = name.split(' ')[0].toLowerCase().normalize('NFD').replace(/[^a-z]/g, '');
      db.users.push({
        id: `u_${s.id.slice(3)}_${i + 1}`, companyId: s.id, name, email: `${first}@${s.domain}`, role,
        status: 'active', password: null, color: palette[i % palette.length], createdAt,
      });
    });

    const customerCount = 3;
    const customerIds = [];
    for (let i = 0; i < customerCount; i++) {
      const cid = `c_${s.id.slice(3)}_${i + 1}`;
      customerIds.push(cid);
      db.customers.push({ id: cid, companyId: s.id, name: `Customer ${i + 1} of ${s.name}`, email: `customer${i + 1}@client-${s.id.slice(3)}.example`, org: '', createdAt });
    }

    const ticketCount = Math.max(2, s.people.length + 1);
    for (let i = 0; i < ticketCount; i++) {
      const tid = `t_${s.id.slice(3)}_${i + 1}`;
      const ageMs = Math.min(s.joinedDays * DAY - HOUR, (i + 1) * 2 * DAY);
      const agent = db.users.find((u) => u.id === `u_${s.id.slice(3)}_${(i % s.people.length) + 1}`);
      db.tickets.push({
        id: tid, companyId: s.id, number: company.nextTicketNumber++, subject: subjects[i % subjects.length],
        status: ['open', 'pending', 'resolved', 'closed'][i % 4], priority: ['medium', 'high', 'low', 'urgent'][i % 4],
        category: 'General', customerId: customerIds[i % customerIds.length], assigneeId: i % 3 === 0 ? null : agent?.id ?? null,
        channel: 'email', tags: [], createdAt: iso(ageMs), updatedAt: iso(ageMs),
      });
      db.messages.push({ id: `m_${s.id.slice(3)}_${i + 1}`, ticketId: tid, authorType: 'customer', authorId: customerIds[i % customerIds.length], internal: false, createdAt: iso(ageMs), body: 'Hello, we need some help with this. Thank you.' });
    }

    const price = findPlan(db, s.plan).price;
    s.invoices.forEach((status, monthsAgo) => {
      db.invoices.push({
        id: `inv_${s.id.slice(3)}_${monthsAgo + 1}`, companyId: s.id, number: `DSK-${invoiceNo++}`,
        plan: s.plan, cycle: 'monthly', seats: s.people.length, amount: price * s.people.length,
        status, date: monthStart(monthsAgo),
      });
    });
  });
}
