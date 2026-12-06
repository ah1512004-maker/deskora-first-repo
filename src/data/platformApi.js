// Super admin (Deskora owner) data functions.
// Works across ALL companies. Shows only Deskora staff and each company's admins,
// never a company's agents or customers.

import { readDb, mutate, uid, getSessionUserId } from './store.js';
import {
  ensureRoleData, platformSession, fail, clean, isEmail, now, slugify, findPlan, companyStatus,
  seatsUsed, publicUser, byNewest, LANGUAGES,
} from './roleData.js';
import { TRIAL_DAYS } from './plans.js';
import { notifyEvents } from './api.js';
import { ROLES } from './roles.js';

const DAY = 86_400_000;

export const STAFF_ROLES = { superadmin: 'Super admin', support: 'Platform support', billing: 'Billing staff' };
export const COMPANY_ADMIN_ROLES = { owner: 'Company owner', admin: 'Company admin' };

/** The logged-in Deskora staff member, or null. */
export async function getPlatformMe() {
  ensureRoleData();
  const db = readDb();
  const user = db?.users.find((u) => u.id === getSessionUserId() && u.status === 'active' && u.role === ROLES.SUPER_ADMIN);
  return user ? db.platformStaff?.find((s) => s.id === user.id && s.status === 'active') ?? null : null;
}

/* ───────────────────────── Companies ───────────────────────── */

function companyRow(db, c) {
  return {
    id: c.id,
    name: c.name,
    slug: c.slug,
    supportEmail: c.supportEmail,
    plan: findPlan(db, c.plan),
    agents: seatsUsed(db, c.id),
    tickets: db.tickets.filter((t) => t.companyId === c.id).length,
    createdAt: c.createdAt,
    status: companyStatus(c),
  };
}

export async function listCompanies({ q = '', status = 'all' } = {}) {
  const { db } = platformSession();
  const query = clean(q).toLowerCase();
  return db.companies
    .map((c) => companyRow(db, c))
    .filter((c) => status === 'all' || c.status === status)
    .filter((c) => !query || c.name.toLowerCase().includes(query) || c.supportEmail.toLowerCase().includes(query) || c.plan.name.toLowerCase().includes(query))
    .sort(byNewest('createdAt'));
}

export async function getCompanyDetails(id) {
  const { db } = platformSession();
  const c = db.companies.find((x) => x.id === id);
  if (!c) fail('This company does not exist.');
  const tickets = db.tickets.filter((t) => t.companyId === id);
  return {
    company: { ...companyRow(db, c), trialEndsAt: c.trialEndsAt, currentPeriodEnd: c.currentPeriodEnd },
    admins: db.users.filter((u) => u.companyId === id && (u.role === 'owner' || u.role === 'admin') && u.status !== 'removed').map(publicUser),
    ticketStats: {
      open: tickets.filter((t) => t.status === 'open').length,
      pending: tickets.filter((t) => t.status === 'pending').length,
      solved: tickets.filter((t) => t.status === 'resolved' || t.status === 'closed').length,
    },
    invoices: db.invoices.filter((i) => i.companyId === id).sort(byNewest('date')),
    planRequests: db.planRequests
      .filter((r) => r.companyId === id)
      .sort(byNewest('createdAt'))
      .map((r) => ({ ...r, fromPlan: findPlan(db, r.fromPlan), toPlan: findPlan(db, r.toPlan) })),
  };
}

export async function addCompany({ name, supportEmail, plan, ownerName, ownerEmail, trial }) {
  const { db } = platformSession();
  if (!clean(name)) fail('Enter the company name.');
  if (!isEmail(supportEmail)) fail('Enter a valid support email.');
  if (!db.plans.some((p) => p.id === plan)) fail('Choose a plan.');
  if (!clean(ownerName)) fail('Enter the name of the company admin.');
  if (!isEmail(ownerEmail)) fail('Enter a valid email for the company admin.');
  if (db.users.some((u) => u.status !== 'removed' && u.email.toLowerCase() === clean(ownerEmail).toLowerCase())) {
    fail('Someone with this admin email already has an account.');
  }
  return mutate((d) => {
    let slug = slugify(name);
    while (d.companies.some((c) => c.slug === slug)) slug = `${slugify(name)}-${Math.floor(Math.random() * 900 + 100)}`;
    const ends = new Date(Date.now() + (trial ? TRIAL_DAYS : 30) * DAY).toISOString();
    const company = {
      id: uid('co'), name: clean(name), slug, supportEmail: clean(supportEmail), brandColor: '#7c3aed',
      plan, cycle: 'monthly', status: trial ? 'trialing' : 'active', suspended: false,
      trialEndsAt: ends, currentPeriodEnd: ends, card: null, nextTicketNumber: 1001, createdAt: now(),
      language: 'en', workingHours: { days: 'mon-fri', start: '09:00', end: '18:00' }, logo: null,
    };
    d.companies.push(company);
    // The admin is invited. There is no email server, so nothing is really sent and no password is created.
    d.users.push({
      id: uid('u'), companyId: company.id, name: clean(ownerName), email: clean(ownerEmail), role: 'owner',
      status: 'invited', password: null, color: '#7c3aed', createdAt: now(),
    });
    return company;
  });
}

export async function setCompanySuspended(id, suspended) {
  platformSession();
  mutate((d) => {
    const c = d.companies.find((x) => x.id === id);
    if (!c) fail('This company does not exist.');
    c.suspended = Boolean(suspended);
    notifyEvents.subscriptionChanged(d, c, suspended ? 'Your workspace was suspended' : 'Your workspace is active again', suspended ? 'Deskora suspended this workspace. Contact Deskora support.' : 'Deskora reactivated this workspace.');
  });
}

export async function decidePlanRequest(requestId, approve) {
  platformSession();
  mutate((d) => {
    const r = d.planRequests.find((x) => x.id === requestId);
    if (!r || r.status !== 'pending') fail('This request was already handled.');
    const c = d.companies.find((x) => x.id === r.companyId);
    if (approve) {
      const plan = findPlan(d, r.toPlan);
      if (plan.maxAgents != null && seatsUsed(d, c.id) > plan.maxAgents) fail(`${c.name} has more agents than ${plan.name} allows.`);
      c.plan = r.toPlan;
    }
    r.status = approve ? 'approved' : 'declined';
    r.decidedAt = now();
    notifyEvents.subscriptionChanged(d, c, approve ? `Plan change approved: ${findPlan(d, r.toPlan).name}` : 'Plan change declined', approve ? 'Deskora approved your plan change request.' : `Deskora declined the change to ${findPlan(d, r.toPlan).name}.`);
  });
}

/* ───────────────────────── Plans ───────────────────────── */

export async function listPlans() {
  const { db } = platformSession();
  return db.plans.map((p) => ({ ...p, companies: db.companies.filter((c) => c.plan === p.id).length }));
}

export async function savePlan({ id, name, price, maxAgents, features }) {
  platformSession();
  const priceNum = Number(price);
  if (!clean(name)) fail('Enter a plan name.');
  if (clean(price) === '' || !Number.isFinite(priceNum) || priceNum < 0) fail('Enter a price of 0 or more.');
  let max = null;
  if (clean(maxAgents) !== '') {
    max = Number(maxAgents);
    if (!Number.isInteger(max) || max < 1) fail('Max agents must be a whole number of 1 or more, or empty for unlimited.');
  }
  const list = (features ?? []).map(clean).filter(Boolean);
  return mutate((d) => {
    if (d.plans.some((p) => p.id !== id && p.name.toLowerCase() === clean(name).toLowerCase())) fail('Another plan already has this name.');
    if (id) {
      const p = d.plans.find((x) => x.id === id);
      if (!p) fail('This plan does not exist.');
      const tooSmall = max != null && d.companies.find((c) => c.plan === id && seatsUsed(d, c.id) > max);
      if (tooSmall) fail(`${tooSmall.name} already uses more than ${max} agents on this plan.`);
      Object.assign(p, { name: clean(name), price: +priceNum.toFixed(2), maxAgents: max, features: list });
      return p;
    }
    let newId = slugify(name);
    while (d.plans.some((p) => p.id === newId)) newId = `${slugify(name)}-${Math.floor(Math.random() * 900 + 100)}`;
    const p = { id: newId, name: clean(name), price: +priceNum.toFixed(2), maxAgents: max, features: list, createdAt: now() };
    d.plans.push(p);
    return p;
  });
}

export async function removePlan(id) {
  platformSession();
  mutate((d) => {
    const users = d.companies.filter((c) => c.plan === id).length;
    if (users) fail(`${users} ${users === 1 ? 'company uses' : 'companies use'} this plan. Move them to another plan first.`);
    if (d.plans.length <= 1) fail('Keep at least one plan.');
    d.plans = d.plans.filter((p) => p.id !== id);
  });
}

/* ───────────────────────── Platform users ───────────────────────── */
// Two kinds of people: Deskora staff ("staff") and each company's admins ("company").

function userRows(db) {
  const staff = db.platformStaff.map((s) => ({
    key: `staff:${s.id}`, kind: 'staff', id: s.id, name: s.name, email: s.email, role: s.role,
    roleLabel: STAFF_ROLES[s.role], company: 'Deskora', status: s.status, color: s.color, createdAt: s.createdAt,
  }));
  const admins = db.users
    .filter((u) => (u.role === 'owner' || u.role === 'admin') && u.status !== 'removed')
    .map((u) => ({
      key: `company:${u.id}`, kind: 'company', id: u.id, name: u.name, email: u.email, role: u.role,
      roleLabel: COMPANY_ADMIN_ROLES[u.role], company: db.companies.find((c) => c.id === u.companyId)?.name ?? '—',
      companyId: u.companyId, status: u.status, color: u.color, createdAt: u.createdAt,
    }));
  return [...staff, ...admins];
}

export async function listPlatformUsers({ q = '', kind = 'all' } = {}) {
  const { db, staff } = platformSession();
  const query = clean(q).toLowerCase();
  return userRows(db)
    .filter((u) => kind === 'all' || u.kind === kind)
    .filter((u) => !query || [u.name, u.email, u.company].some((v) => v.toLowerCase().includes(query)))
    .map((u) => ({ ...u, isMe: u.kind === 'staff' && u.id === staff.id }))
    .sort((a, b) => (a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind === 'staff' ? -1 : 1));
}

function emailTaken(db, email) {
  const lower = clean(email).toLowerCase();
  return db.platformStaff.some((s) => s.email.toLowerCase() === lower)
    || db.users.some((u) => u.status !== 'removed' && u.email.toLowerCase() === lower);
}

export async function invitePlatformUser({ name, email, role, companyId }) {
  const { db } = platformSession();
  if (!clean(name)) fail('Enter a name.');
  if (!isEmail(email)) fail('Enter a valid email.');
  const isStaff = role in STAFF_ROLES;
  if (!isStaff && !(role in COMPANY_ADMIN_ROLES)) fail('Choose a role.');
  if (!isStaff && !db.companies.some((c) => c.id === companyId)) fail('Choose the company this admin belongs to.');
  if (emailTaken(db, email)) fail('Someone with this email already has an account.');
  mutate((d) => {
    if (isStaff) {
      d.platformStaff.push({ id: uid('ps'), name: clean(name), email: clean(email), role, status: 'active', invited: true, color: '#2f6f8f', createdAt: now() });
    } else {
      d.users.push({ id: uid('u'), companyId, name: clean(name), email: clean(email), role, status: 'invited', password: null, color: '#2f6f8f', createdAt: now() });
    }
  });
}

export async function changePlatformUserRole(kind, id, role) {
  const { staff } = platformSession();
  mutate((d) => {
    if (kind === 'staff') {
      if (!(role in STAFF_ROLES)) fail('Choose a staff role.');
      if (id === staff.id) fail('You cannot change your own role.');
      const s = d.platformStaff.find((x) => x.id === id);
      if (!s) fail('This user does not exist.');
      s.role = role;
      return;
    }
    if (!(role in COMPANY_ADMIN_ROLES)) fail('Choose a company role.');
    const u = d.users.find((x) => x.id === id);
    if (!u) fail('This user does not exist.');
    if (u.role === 'owner' && role !== 'owner') {
      const owners = d.users.filter((x) => x.companyId === u.companyId && x.role === 'owner' && x.status !== 'removed');
      if (owners.length <= 1) fail('Every company needs an owner. Make another admin the owner first.');
    }
    u.role = role;
  });
}

export async function setPlatformUserDisabled(kind, id, disabled) {
  const { staff } = platformSession();
  mutate((d) => {
    if (kind === 'staff') {
      if (id === staff.id) fail('You cannot disable yourself.');
      const s = d.platformStaff.find((x) => x.id === id);
      if (!s) fail('This user does not exist.');
      s.status = disabled ? 'disabled' : 'active';
      return;
    }
    const u = d.users.find((x) => x.id === id);
    if (!u) fail('This user does not exist.');
    if (disabled && u.status !== 'disabled') {
      u.statusBeforeDisable = u.status;
      u.status = 'disabled';
    } else if (!disabled && u.status === 'disabled') {
      u.status = u.statusBeforeDisable ?? 'active';
    }
  });
}

export async function listCompaniesForSelect() {
  const { db } = platformSession();
  return db.companies.map((c) => ({ id: c.id, name: c.name })).sort((a, b) => a.name.localeCompare(b.name));
}

/* ───────────────────────── Payments & revenue ───────────────────────── */

export async function getPayments({ status = 'all' } = {}) {
  const { db } = platformSession();
  const all = db.invoices.map((i) => ({
    ...i,
    status: i.status ?? 'paid',
    companyName: db.companies.find((c) => c.id === i.companyId)?.name ?? 'Deleted company',
    planName: findPlan(db, i.plan).name,
  }));
  const paid = all.filter((i) => i.status === 'paid');
  const d = new Date();
  const sameMonth = (iso, monthsAgo) => {
    const x = new Date(iso);
    const ref = new Date(d.getFullYear(), d.getMonth() - monthsAgo, 1);
    return x.getFullYear() === ref.getFullYear() && x.getMonth() === ref.getMonth();
  };
  const sum = (list) => +list.reduce((a, i) => a + i.amount, 0).toFixed(2);
  const byPlan = db.plans.map((p) => {
    const list = paid.filter((i) => i.plan === p.id);
    return { id: p.id, name: p.name, amount: sum(list), count: list.length };
  });
  return {
    invoices: all.filter((i) => status === 'all' || i.status === status).sort(byNewest('date')),
    thisMonth: sum(paid.filter((i) => sameMonth(i.date, 0))),
    lastMonth: sum(paid.filter((i) => sameMonth(i.date, 1))),
    unpaid: sum(all.filter((i) => i.status !== 'paid')),
    byPlan,
  };
}

/* ───────────────────────── Platform settings ───────────────────────── */

export async function getPlatformSettings() {
  const { db } = platformSession();
  return db.platformSettings;
}

export async function savePlatformSettings({ name, supportEmail, language }) {
  platformSession();
  if (!clean(name)) fail('Enter the platform name.');
  if (!isEmail(supportEmail)) fail('Enter a valid support email.');
  if (!LANGUAGES.some(([code]) => code === language)) fail('Choose a default language.');
  mutate((d) => { d.platformSettings = { name: clean(name), supportEmail: clean(supportEmail), language }; });
}
