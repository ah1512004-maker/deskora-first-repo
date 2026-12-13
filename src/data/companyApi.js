// Company admin data functions. Everything stays inside the admin's own company.
// "Company admin" means the users with the owner or admin role.

import { mutate, uid } from './store.js';
import { notifyEvents } from './api.js';
import {
  memberSession, fail, clean, isEmail, now, average, byNewest, findPlan, seatsUsed, companyStatus,
  firstResponseMs, decorateTicket, publicUser, LANGUAGES, isTeamMember,
} from './roleData.js';

const ADMIN = ['owner', 'admin'];
const DAY = 86_400_000;

/* ───────────────────────── Tickets & assignment ───────────────────────── */

export async function listCompanyTickets({ q = '', status = 'all', priority = 'all', agent = 'all' } = {}) {
  const { db, company } = memberSession(ADMIN);
  const query = clean(q).toLowerCase().replace('#', '');
  return db.tickets
    .filter((t) => t.companyId === company.id)
    .filter((t) => status === 'all' || t.status === status)
    .filter((t) => priority === 'all' || t.priority === priority)
    .filter((t) => agent === 'all' || (agent === 'none' ? !t.assigneeId : t.assigneeId === agent))
    .map((t) => decorateTicket(db, t))
    .filter((t) => !query
      || t.subject.toLowerCase().includes(query)
      || String(t.number).includes(query)
      || t.customer?.name.toLowerCase().includes(query)
      || t.customer?.email.toLowerCase().includes(query))
    .sort(byNewest('updatedAt'));
}

/** People who can take tickets: active members of the company. */
export async function listAssignableAgents() {
  const { db, company } = memberSession(ADMIN);
  return db.users
    .filter((u) => u.companyId === company.id && u.status === 'active' && isTeamMember(u))
    .map((u) => ({
      ...publicUser(u),
      openTickets: db.tickets.filter((t) => t.assigneeId === u.id && (t.status === 'open' || t.status === 'pending')).length,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

const PRIORITY_ORDER = { urgent: 0, high: 1, medium: 2, low: 3 };

/** Open and pending tickets, unassigned first, then the most urgent. */
export async function getAssignmentQueue() {
  const { db, company } = memberSession(ADMIN);
  return db.tickets
    .filter((t) => t.companyId === company.id && (t.status === 'open' || t.status === 'pending'))
    .map((t) => decorateTicket(db, t))
    .sort((a, b) => (Boolean(a.assigneeId) - Boolean(b.assigneeId))
      || (PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority])
      || a.createdAt.localeCompare(b.createdAt));
}

export async function assignTicket(ticketId, agentId) {
  const { user, company } = memberSession(ADMIN);
  mutate((db) => {
    const t = db.tickets.find((x) => x.id === ticketId && x.companyId === company.id);
    if (!t) fail('This ticket does not exist.');
    if (!agentId) fail('Choose an agent.');
    const agent = db.users.find((u) => u.id === agentId && u.companyId === company.id && u.status === 'active' && isTeamMember(u));
    if (!agent) fail('This agent is not active. Choose someone else.');
    const changed = t.assigneeId !== agent.id;
    t.assigneeId = agent.id;
    t.updatedAt = now();
    if (changed) notifyEvents.ticketAssigned(db, t, user.id);
  });
}

/* ───────────────────────── Team ───────────────────────── */

export async function listTeamMembers() {
  const { db, user, company } = memberSession(ADMIN);
  const plan = findPlan(db, company.plan);
  const members = db.users
    .filter((u) => u.companyId === company.id && u.status !== 'removed' && isTeamMember(u))
    .map((u) => ({
      ...publicUser(u),
      isMe: u.id === user.id,
      openTickets: db.tickets.filter((t) => t.assigneeId === u.id && (t.status === 'open' || t.status === 'pending')).length,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return { members, seatsUsed: seatsUsed(db, company.id), maxAgents: plan.maxAgents, planName: plan.name };
}

function checkSeat(db, company) {
  const plan = findPlan(db, company.plan);
  if (plan.maxAgents != null && seatsUsed(db, company.id) >= plan.maxAgents) {
    fail(`Your ${plan.name} plan includes ${plan.maxAgents} agents and all are used. Request a plan change on the Subscription page.`);
  }
}

export async function inviteAgent({ name, email, role }) {
  const { db, company } = memberSession(ADMIN);
  if (!clean(name)) fail('Enter a name.');
  if (!isEmail(email)) fail('Enter a valid email.');
  if (!['agent', 'admin'].includes(role)) fail('Choose a role.');
  checkSeat(db, company);
  return mutate((d) => {
    if (d.users.some((u) => u.status !== 'removed' && u.email.toLowerCase() === clean(email).toLowerCase())) fail('Someone with this email already has an account.');
    // Demo invitation: nothing is emailed and no password is created or shown.
    const palette = ['#2f6f8f', '#6b5b95', '#3d7a5c', '#a0522d', '#5a6b7d'];
    const member = {
      id: uid('u'), companyId: company.id, name: clean(name), email: clean(email), role, status: 'invited',
      password: null, color: palette[d.users.length % palette.length], createdAt: now(),
    };
    d.users.push(member);
    return publicUser(member);
  });
}

export async function editAgent(id, { name, email, role }) {
  const { user, company } = memberSession(ADMIN);
  if (!clean(name)) fail('Enter a name.');
  if (!isEmail(email)) fail('Enter a valid email.');
  mutate((d) => {
    const m = d.users.find((u) => u.id === id && u.companyId === company.id && u.status !== 'removed' && isTeamMember(u));
    if (!m) fail('This team member does not exist.');
    if (d.users.some((u) => u.id !== id && u.status !== 'removed' && u.email.toLowerCase() === clean(email).toLowerCase())) fail('Another account uses this email.');
    m.name = clean(name);
    m.email = clean(email);
    if (role && role !== m.role) {
      if (m.role === 'owner') fail('The owner\'s role cannot be changed here.');
      if (m.id === user.id) fail('You cannot change your own role.');
      if (!['agent', 'admin'].includes(role)) fail('Choose a role.');
      m.role = role;
    }
  });
}

/** Deactivates or reactivates a member. Deactivated members cannot log in and their open tickets become unassigned. */
export async function setAgentActive(id, active) {
  const { db, user, company } = memberSession(ADMIN);
  if (id === user.id) fail('You cannot deactivate yourself.');
  if (active) checkSeat(db, company);
  return mutate((d) => {
    const m = d.users.find((u) => u.id === id && u.companyId === company.id && u.status !== 'removed' && isTeamMember(u));
    if (!m) fail('This team member does not exist.');
    if (m.role === 'owner') fail('The owner cannot be deactivated.');
    let unassigned = 0;
    if (!active && m.status !== 'disabled') {
      m.statusBeforeDisable = m.status;
      m.status = 'disabled';
      d.tickets.forEach((t) => {
        if (t.assigneeId === id && (t.status === 'open' || t.status === 'pending')) { t.assigneeId = null; unassigned++; }
      });
    } else if (active && m.status === 'disabled') {
      m.status = m.statusBeforeDisable ?? 'active';
    }
    return { unassigned };
  });
}

/* ───────────────────────── Customers ───────────────────────── */

function lastContact(db, customer) {
  const ticketIds = new Set(db.tickets.filter((t) => t.customerId === customer.id).map((t) => t.id));
  return db.messages
    .filter((m) => ticketIds.has(m.ticketId) && !m.internal)
    .map((m) => m.createdAt)
    .sort()
    .at(-1) ?? customer.createdAt;
}

export async function listCompanyCustomers(q = '') {
  const { db, company } = memberSession(ADMIN);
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
        lastContact: lastContact(db, c),
      };
    })
    .sort(byNewest('lastContact'));
}

export async function getCompanyCustomer(id) {
  const { db, company } = memberSession(ADMIN);
  const customer = db.customers.find((c) => c.id === id && c.companyId === company.id);
  if (!customer) fail('This customer does not exist.');
  const tickets = db.tickets
    .filter((t) => t.customerId === id)
    .map((t) => decorateTicket(db, t))
    .sort(byNewest('createdAt'));
  const ratings = tickets.filter((t) => t.rating).map((t) => t.rating.score);
  return { customer, tickets, lastContact: lastContact(db, customer), averageRating: average(ratings) };
}

/* ───────────────────────── Roles & permissions ───────────────────────── */

export const PERMISSIONS = [
  ['tickets.viewAll', 'See all company tickets'],
  ['tickets.reply', 'Reply to customers'],
  ['tickets.notes', 'Write internal notes'],
  ['tickets.status', 'Change ticket status and priority'],
  ['tickets.assign', 'Assign and reassign tickets'],
  ['customers.manage', 'See and manage customers'],
  ['team.manage', 'Invite, edit and deactivate agents'],
  ['reports.view', 'See analytics and reports'],
  ['quality.view', 'See quality reviews (AI Quality Supervisor)'],
  ['billing.manage', 'See billing and request plan changes'],
  ['settings.manage', 'Change company settings'],
  ['roles.manage', 'Manage roles and permissions'],
];
export const ROLE_NAMES = { admin: 'Company admin', agent: 'Support agent' };
/** Permissions that cannot be turned off, so the company never locks itself out. */
export const LOCKED_PERMISSIONS = { admin: ['roles.manage', 'team.manage'], agent: [] };

const DEFAULT_PERMISSIONS = {
  admin: PERMISSIONS.map(([key]) => key),
  agent: ['tickets.viewAll', 'tickets.reply', 'tickets.notes', 'tickets.status'],
};

export async function getRolePermissions() {
  const { company } = memberSession(ADMIN);
  return { admin: company.permissions?.admin ?? DEFAULT_PERMISSIONS.admin, agent: company.permissions?.agent ?? DEFAULT_PERMISSIONS.agent };
}

export async function saveRolePermissions({ admin, agent }) {
  const { company } = memberSession(ADMIN);
  const valid = new Set(PERMISSIONS.map(([key]) => key));
  const tidy = (list, role) => [...new Set([...(list ?? []), ...LOCKED_PERMISSIONS[role]])].filter((k) => valid.has(k));
  mutate((d) => {
    d.companies.find((c) => c.id === company.id).permissions = { admin: tidy(admin, 'admin'), agent: tidy(agent, 'agent') };
  });
}

/* ───────────────────────── Analytics ───────────────────────── */

function startOfWeek(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // Monday
  return d;
}

/** from / to are "YYYY-MM-DD" strings from a date input. */
export async function getAnalytics({ from, to }) {
  const { db, company } = memberSession(ADMIN);
  const start = new Date(`${from}T00:00:00`);
  const end = new Date(`${to}T23:59:59.999`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) fail('Choose a start and an end date.');
  if (start > end) fail('The start date must be on or before the end date.');
  if (end - start > 366 * DAY) fail('Choose a range of one year or less.');

  const tickets = db.tickets.filter((t) => t.companyId === company.id && new Date(t.createdAt) >= start && new Date(t.createdAt) <= end);
  const weeks = [];
  for (let w = startOfWeek(start); w <= end; w = new Date(w.getTime() + 7 * DAY)) {
    const next = new Date(w.getTime() + 7 * DAY);
    weeks.push({ weekStart: w.toISOString(), count: tickets.filter((t) => new Date(t.createdAt) >= w && new Date(t.createdAt) < next).length });
  }

  const responseOf = (list) => average(list.map((t) => firstResponseMs(db, t)).filter((x) => x !== null));
  const scores = (list) => list.filter((t) => t.rating).map((t) => t.rating.score);
  const allScores = scores(tickets);

  const perAgent = db.users
    .filter((u) => u.companyId === company.id && u.status !== 'removed' && isTeamMember(u))
    .map((u) => {
      const mine = tickets.filter((t) => t.assigneeId === u.id);
      return {
        id: u.id, name: u.name, color: u.color, status: u.status,
        assigned: mine.length,
        solved: mine.filter((t) => t.status === 'resolved' || t.status === 'closed').length,
        avgResponseMs: responseOf(mine),
        csat: average(scores(mine)),
      };
    })
    .filter((a) => a.assigned > 0 || a.status === 'active')
    .sort((a, b) => b.assigned - a.assigned);

  return {
    total: tickets.length,
    solved: tickets.filter((t) => t.status === 'resolved' || t.status === 'closed').length,
    unassigned: tickets.filter((t) => !t.assigneeId).length,
    weeks,
    avgResponseMs: responseOf(tickets),
    perAgent,
    csat: {
      average: average(allScores),
      count: allScores.length,
      satisfiedPercent: allScores.length ? Math.round((allScores.filter((s) => s >= 4).length / allScores.length) * 100) : null,
    },
  };
}

/* ───────────────────────── Subscription & billing ───────────────────────── */

export async function getSubscription() {
  const { db, company } = memberSession(ADMIN);
  const plan = findPlan(db, company.plan);
  const seats = seatsUsed(db, company.id);
  return {
    plan,
    plans: db.plans,
    seats,
    status: companyStatus(company),
    trialEndsAt: company.trialEndsAt,
    nextPaymentDate: company.currentPeriodEnd,
    nextAmount: +(plan.price * seats).toFixed(2),
    invoices: db.invoices.filter((i) => i.companyId === company.id).map((i) => ({ ...i, status: i.status ?? 'paid', planName: findPlan(db, i.plan).name })).sort(byNewest('date')),
    pendingRequest: db.planRequests.find((r) => r.companyId === company.id && r.status === 'pending') ?? null,
    lastRequest: db.planRequests.filter((r) => r.companyId === company.id).sort(byNewest('createdAt'))[0] ?? null,
  };
}

export async function requestPlanChange({ planId, note }) {
  const { db, user, company } = memberSession(ADMIN);
  const plan = db.plans.find((p) => p.id === planId);
  if (!plan) fail('Choose a plan.');
  if (plan.id === company.plan) fail('You are already on this plan. Choose a different one.');
  if (plan.maxAgents != null && seatsUsed(db, company.id) > plan.maxAgents) {
    fail(`${plan.name} allows ${plan.maxAgents} agents and you have ${seatsUsed(db, company.id)}. Deactivate agents first.`);
  }
  if (clean(note).length > 500) fail('Keep the note under 500 characters.');
  mutate((d) => {
    if (d.planRequests.some((r) => r.companyId === company.id && r.status === 'pending')) fail('You already have a plan change request waiting.');
    d.planRequests.push({
      id: uid('pr'), companyId: company.id, fromPlan: company.plan, toPlan: plan.id, note: clean(note),
      status: 'pending', requestedBy: user.name, createdAt: now(),
    });
    notifyEvents.platform(d, `${company.name} asked for the ${plan.name} plan`, `Requested by ${user.name}. Approve or decline it on the company page.`, `/app/super-admin/companies/${company.id}`);
  });
}

/* ───────────────────────── Company settings ───────────────────────── */

export const WORK_DAYS = { 'mon-fri': 'Monday to Friday', 'mon-sat': 'Monday to Saturday', 'every-day': 'Every day' };

export async function getCompanySettings() {
  const { company } = memberSession(ADMIN);
  return {
    name: company.name,
    supportEmail: company.supportEmail,
    logo: company.logo ?? null,
    workingHours: company.workingHours ?? { days: 'mon-fri', start: '09:00', end: '18:00' },
    language: company.language ?? 'en',
  };
}

export async function saveCompanySettings({ name, supportEmail, logo, workingHours, language }) {
  const { company } = memberSession(ADMIN);
  if (!clean(name)) fail('Enter the company name.');
  if (!isEmail(supportEmail)) fail('Enter a valid support email.');
  if (!workingHours || !(workingHours.days in WORK_DAYS)) fail('Choose the working days.');
  if (!/^\d{2}:\d{2}$/.test(workingHours.start) || !/^\d{2}:\d{2}$/.test(workingHours.end)) fail('Enter the opening and closing times.');
  if (workingHours.start >= workingHours.end) fail('The closing time must be after the opening time.');
  if (!LANGUAGES.some(([code]) => code === language)) fail('Choose a default language.');
  let savedLogo = null;
  if (logo) {
    // Demo only: we keep the file name and size, the image itself is not uploaded.
    if (!/\.(png|jpe?g|svg|webp|gif)$/i.test(logo.name)) fail('The logo must be an image (PNG, JPG, SVG, WEBP or GIF).');
    if (logo.size > 2 * 1024 * 1024) fail('The logo must be 2 MB or smaller.');
    savedLogo = { name: clean(logo.name), size: Number(logo.size) || 0 };
  }
  mutate((d) => {
    Object.assign(d.companies.find((c) => c.id === company.id), {
      name: clean(name), supportEmail: clean(supportEmail), logo: savedLogo,
      workingHours: { days: workingHours.days, start: workingHours.start, end: workingHours.end }, language,
    });
  });
}
