// Live numbers for the four overview dashboards (Super Admin, Company Admin,
// Support Agent, Customer). Every value is computed from the one shared demo
// database, so the dashboards change as soon as a ticket, rating, plan or
// payment changes anywhere in the app.

import {
  platformSession, memberSession, customerSession, average, byNewest, decorateTicket, ticketThread,
  firstResponseMs, findPlan, companyStatus, seatsUsed, isTeamMember,
} from './roleData.js';
import { ROLES } from './roles.js';

const DAY = 86_400_000;
const HOUR = 3_600_000;
const isSolved = (t) => t.status === 'resolved' || t.status === 'closed';
const isActive = (t) => t.status === 'open' || t.status === 'pending';
const pct = (part, whole) => (whole ? Math.round((part / whole) * 100) : null);
const PRIORITY_ORDER = { urgent: 0, high: 1, medium: 2, low: 3 };

function startOfDay(ms) {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** The last 7 days, oldest first: [{ label: 'Mon', fullLabel: 'Monday, Dec 1', start, end }] */
function lastSevenDays() {
  const today = startOfDay(Date.now());
  return Array.from({ length: 7 }, (_, i) => {
    const start = today - (6 - i) * DAY;
    const d = new Date(start);
    return {
      start,
      end: start + DAY,
      label: d.toLocaleDateString('en-US', { weekday: 'short' }),
      fullLabel: d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }),
    };
  });
}

const inRange = (iso, from, to) => {
  const t = new Date(iso).getTime();
  return t >= from && t < to;
};

/* ───────────────────────── Super Admin ───────────────────────── */

export async function getPlatformOverview() {
  const { db } = platformSession();
  const now = new Date();
  const monthStart = (ago) => new Date(now.getFullYear(), now.getMonth() - ago, 1).getTime();
  const paid = db.invoices.filter((i) => (i.status ?? 'paid') === 'paid');
  const revenueIn = (ago) => paid.filter((i) => inRange(i.date, monthStart(ago), monthStart(ago - 1))).reduce((a, i) => a + i.amount, 0);

  const companies = db.companies.map((c) => ({ ...c, state: companyStatus(c) }));
  const team = db.users.filter((u) => isTeamMember(u) && u.status !== 'removed');
  const customerLogins = db.users.filter((u) => u.role === ROLES.CUSTOMER && u.status === 'active');
  const thisMonth = revenueIn(0);
  const lastMonth = revenueIn(1);
  const newThisMonth = companies.filter((c) => new Date(c.createdAt).getTime() >= monthStart(0)).length;

  const ticketsThisMonth = db.tickets.filter((t) => new Date(t.createdAt).getTime() >= monthStart(0));
  const responses = db.tickets.filter((t) => new Date(t.createdAt).getTime() >= Date.now() - 30 * DAY)
    .map((t) => firstResponseMs(db, t)).filter((x) => x !== null);

  return {
    totalCompanies: companies.length,
    newThisMonth,
    activeSubscriptions: companies.filter((c) => c.state === 'active').length,
    trials: companies.filter((c) => c.state === 'trial').length,
    suspended: companies.filter((c) => c.state === 'suspended').length,
    teamUsers: team.length,
    customerLogins: customerLogins.length,
    monthlyRevenue: thisMonth,
    lastMonthRevenue: lastMonth,
    revenueChange: lastMonth ? Math.round(((thisMonth - lastMonth) / lastMonth) * 1000) / 10 : null,
    revenueByMonth: Array.from({ length: 6 }, (_, i) => {
      const ago = 5 - i;
      const d = new Date(monthStart(ago));
      return {
        label: d.toLocaleDateString('en-US', { month: 'short' }),
        fullLabel: d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
        value: revenueIn(ago),
      };
    }),
    planSplit: (db.plans ?? []).map((p) => ({ id: p.id, plan: p.name, companies: companies.filter((c) => c.plan === p.id).length })),
    stats: {
      ticketsThisMonth: ticketsThisMonth.length,
      avgFirstResponseMs: average(responses),
      pendingPlanRequests: (db.planRequests ?? []).filter((r) => r.status === 'pending').length,
      unpaidInvoices: db.invoices.filter((i) => (i.status ?? 'paid') !== 'paid').length,
    },
    newest: [...companies].sort(byNewest('createdAt')).slice(0, 5).map((c) => {
      const owner = db.users.find((u) => u.companyId === c.id && u.role === ROLES.OWNER);
      return { id: c.id, name: c.name, owner: owner?.name ?? '—', plan: findPlan(db, c.plan).name, status: c.state, createdAt: c.createdAt };
    }),
  };
}

/* ───────────────────────── Company Admin ───────────────────────── */

export async function getCompanyOverview() {
  const { db, company } = memberSession([ROLES.OWNER, ROLES.ADMIN]);
  const tickets = db.tickets.filter((t) => t.companyId === company.id);
  const rated = tickets.filter((t) => t.rating);
  const days = lastSevenDays();
  const monthAgo = Date.now() - 30 * DAY;
  const members = db.users.filter((u) => u.companyId === company.id && isTeamMember(u) && u.status !== 'removed');
  const responseOf = (list) => average(list.map((t) => firstResponseMs(db, t)).filter((x) => x !== null));

  return {
    companyName: company.name,
    planName: findPlan(db, company.plan).name,
    totalTickets: tickets.length,
    open: tickets.filter((t) => t.status === 'open').length,
    pending: tickets.filter((t) => t.status === 'pending').length,
    solved: tickets.filter(isSolved).length,
    unassigned: tickets.filter((t) => isActive(t) && !t.assigneeId).length,
    newThisWeek: tickets.filter((t) => new Date(t.createdAt).getTime() >= days[0].start).length,
    activeAgents: members.filter((u) => u.status === 'active').length,
    totalAgents: members.length,
    seats: seatsUsed(db, company.id),
    csat: pct(rated.filter((t) => t.rating.score >= 4).length, rated.length),
    ratingCount: rated.length,
    avgRating: average(rated.map((t) => t.rating.score)),
    avgResponseMs: responseOf(tickets.filter((t) => new Date(t.createdAt).getTime() >= monthAgo)),
    ticketsPerDay: days.map((d) => ({ label: d.label, fullLabel: d.fullLabel, value: tickets.filter((t) => inRange(t.createdAt, d.start, d.end)).length })),
    agents: members
      .map((u) => {
        const mine = tickets.filter((t) => t.assigneeId === u.id);
        const mineRated = mine.filter((t) => t.rating);
        return {
          id: u.id, name: u.name, color: u.color, role: u.role, status: u.status,
          open: mine.filter(isActive).length,
          solved: mine.filter(isSolved).length,
          csat: pct(mineRated.filter((t) => t.rating.score >= 4).length, mineRated.length),
          avgResponseMs: responseOf(mine),
        };
      })
      .sort((a, b) => b.solved - a.solved),
    recent: [...tickets].sort(byNewest('updatedAt')).slice(0, 5).map((t) => decorateTicket(db, t)),
  };
}

/* ───────────────────────── Support Agent ───────────────────────── */

export async function getAgentOverview() {
  const { db, user, company } = memberSession();
  const companyTickets = db.tickets.filter((t) => t.companyId === company.id);
  const mine = companyTickets.filter((t) => t.assigneeId === user.id);
  const days = lastSevenDays();
  const monthAgo = Date.now() - 30 * DAY;
  const solvedAt = (t) => t.resolvedAt ?? t.updatedAt;
  const mineRated = mine.filter((t) => t.rating);
  const responses = mine.map((t) => firstResponseMs(db, t)).filter((x) => x !== null);
  const SLA_MS = 4 * HOUR;

  // Rank among active teammates by tickets solved in the last 30 days.
  const solvedRecently = (id) => companyTickets.filter((t) => t.assigneeId === id && isSolved(t) && new Date(solvedAt(t)).getTime() >= monthAgo).length;
  const team = db.users.filter((u) => u.companyId === company.id && isTeamMember(u) && u.status === 'active');
  const ranked = team.map((u) => ({ id: u.id, solved: solvedRecently(u.id) })).sort((a, b) => b.solved - a.solved);
  const rank = ranked.findIndex((r) => r.id === user.id) + 1;

  return {
    firstName: user.name.split(' ')[0],
    assigned: mine.filter(isActive).length,
    newToday: mine.filter((t) => isActive(t) && new Date(t.createdAt).getTime() >= startOfDay(Date.now())).length,
    pending: mine.filter((t) => t.status === 'pending').length,
    resolved: mine.filter((t) => isSolved(t) && new Date(solvedAt(t)).getTime() >= monthAgo).length,
    urgent: mine.filter((t) => isActive(t) && t.priority === 'urgent').length,
    queue: mine.filter(isActive)
      .sort((a, b) => (PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]) || a.createdAt.localeCompare(b.createdAt))
      .slice(0, 6)
      .map((t) => decorateTicket(db, t)),
    solvedWeek: days.map((d) => ({ label: d.label, fullLabel: d.fullLabel, value: mine.filter((t) => isSolved(t) && inRange(solvedAt(t), d.start, d.end)).length })),
    performance: {
      csat: pct(mineRated.filter((t) => t.rating.score >= 4).length, mineRated.length),
      ratingCount: mineRated.length,
      resolutionRate: pct(mine.filter(isSolved).length, mine.length),
      slaMet: pct(responses.filter((ms) => ms <= SLA_MS).length, responses.length),
      firstResponseMs: average(responses),
      rank: rank ? `${rank}${['st', 'nd', 'rd'][rank - 1] ?? 'th'} of ${ranked.length} agents` : '—',
    },
  };
}

/* ───────────────────────── Customer ───────────────────────── */

export async function getCustomerOverview() {
  const { db, user, customer, company } = customerSession();
  const tickets = db.tickets.filter((t) => t.customerId === customer.id).sort(byNewest('updatedAt'));
  const replies = tickets
    .flatMap((t) => ticketThread(db, t.id, { includeNotes: false })
      .filter((m) => !m.fromCustomer)
      .map((m) => ({ ...m, ticketId: t.id, ticketNumber: t.number })))
    .sort(byNewest('createdAt'))
    .slice(0, 3);
  const articles = (db.articles ?? [])
    .filter((a) => a.companyId === company.id && a.status === 'published')
    .sort((a, b) => (b.views ?? 0) - (a.views ?? 0))
    .slice(0, 3)
    .map((a) => ({ id: a.id, title: a.title, category: a.category }));

  return {
    firstName: user.name.split(' ')[0],
    companyName: company.name,
    companySlug: company.slug,
    total: tickets.length,
    open: tickets.filter((t) => t.status === 'open').length,
    pending: tickets.filter((t) => t.status === 'pending').length,
    solved: tickets.filter(isSolved).length,
    toRate: tickets.filter((t) => isSolved(t) && !t.rating).length,
    tickets: tickets.slice(0, 6).map((t) => ({
      id: t.id, number: t.number, subject: t.subject, status: t.status, updatedAt: t.updatedAt,
      agent: db.users.find((u) => u.id === t.assigneeId)?.name ?? null,
      rating: t.rating ?? null,
    })),
    replies,
    articles,
  };
}
