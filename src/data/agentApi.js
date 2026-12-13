// Support agent data functions: the agent's own tickets, replies, internal notes,
// status, priority, attachments and personal performance.
// Company admins can also open a ticket here (it is a shared inbox).

import { mutate, uid } from './store.js';
import { notifyEvents, creditTicketExperience } from './api.js';
import {
  memberSession, fail, clean, now, average, byNewest, decorateTicket, ticketThread, cleanAttachments,
  firstResponseMs, TICKET_STATUSES, TICKET_PRIORITIES,
} from './roleData.js';

const DAY = 86_400_000;

export async function listMyAssignedTickets({ status = 'active', priority = 'all' } = {}) {
  const { db, user, company } = memberSession();
  return db.tickets
    .filter((t) => t.companyId === company.id && t.assigneeId === user.id)
    .filter((t) => (status === 'active' ? t.status === 'open' || t.status === 'pending' : status === 'all' || t.status === status))
    .filter((t) => priority === 'all' || t.priority === priority)
    .map((t) => decorateTicket(db, t))
    .sort(byNewest('updatedAt'));
}

export async function getAgentTicket(id) {
  const { db, company } = memberSession();
  const t = db.tickets.find((x) => x.id === id && x.companyId === company.id);
  if (!t) fail('This ticket does not exist.');
  const description = db.messages
    .filter((m) => m.ticketId === id && m.authorType === 'customer')
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0];
  const attachments = db.messages
    .filter((m) => m.ticketId === id && m.attachments?.length)
    .flatMap((m) => m.attachments.map((f) => ({ ...f, internal: Boolean(m.internal), fromCustomer: m.authorType === 'customer' })));
  return {
    ticket: decorateTicket(db, t),
    description: description?.body ?? '',
    thread: ticketThread(db, id, { includeNotes: true }),
    attachments,
    otherTickets: db.tickets
      .filter((x) => x.customerId === t.customerId && x.id !== t.id)
      .sort(byNewest('createdAt'))
      .slice(0, 5),
  };
}

function findTicket(db, id, companyId) {
  const t = db.tickets.find((x) => x.id === id && x.companyId === companyId);
  if (!t) fail('This ticket does not exist.');
  return t;
}

/** A reply the customer will see in their ticket. */
export async function sendAgentReply(id, { body, attachments }) {
  const { user, company } = memberSession();
  const files = cleanAttachments(attachments);
  if (!clean(body)) fail('Write a reply first.');
  mutate((db) => {
    const t = findTicket(db, id, company.id);
    if (t.status === 'closed') fail('This ticket is closed. Reopen it before replying.');
    db.messages.push({ id: uid('m'), ticketId: id, authorType: 'agent', authorId: user.id, body: clean(body), internal: false, attachments: files, createdAt: now() });
    if (t.status === 'open') t.status = 'pending';
    if (!t.assigneeId) t.assigneeId = user.id;
    t.updatedAt = now();
    notifyEvents.agentReplied(db, t);
  });
}

/** A note only the team can see. It is never shown to the customer. */
export async function addInternalNote(id, { body }) {
  const { user, company } = memberSession();
  if (!clean(body)) fail('Write the note first.');
  mutate((db) => {
    const t = findTicket(db, id, company.id);
    db.messages.push({ id: uid('m'), ticketId: id, authorType: 'agent', authorId: user.id, body: clean(body), internal: true, createdAt: now() });
    t.updatedAt = now();
  });
}

export async function setTicketStatus(id, status) {
  const { company } = memberSession();
  if (!TICKET_STATUSES.includes(status)) fail('Choose a status.');
  mutate((db) => {
    const t = findTicket(db, id, company.id);
    const before = t.status;
    t.status = status;
    if (status === 'resolved' || status === 'closed') t.resolvedAt ??= now();
    else delete t.resolvedAt;
    t.updatedAt = now();
    if (before !== status) notifyEvents.statusChanged(db, t);
    creditTicketExperience(db, t); // smart routing: count the solved ticket once
  });
}

/** The assigned agent hands the ticket back (not their topic). It becomes unassigned for the company admin to reassign. */
export async function passBackTicket(id) {
  const { user, company } = memberSession(['agent']);
  mutate((db) => {
    const t = findTicket(db, id, company.id);
    if (t.assigneeId !== user.id) fail('Only the agent assigned to this ticket can pass it back.');
    if (t.status !== 'open' && t.status !== 'pending') fail('Only open or pending tickets can be passed back.');
    t.assigneeId = null;
    t.returned = { byId: user.id, byName: user.name, at: now() };
    t.updatedAt = now();
    db.messages.push({
      id: uid('m'), ticketId: id, authorType: 'agent', authorId: user.id, internal: true, createdAt: now(),
      body: `Passed back to the company admin: not my topic${t.ai?.topic ? ` (${t.ai.topic})` : ''}. Please assign it to another agent.`,
    });
    notifyEvents.ticketReturned(db, t, user);
  });
}

export async function setTicketPriority(id, priority) {
  const { company } = memberSession();
  if (!TICKET_PRIORITIES.includes(priority)) fail('Choose a priority.');
  mutate((db) => {
    const t = findTicket(db, id, company.id);
    t.priority = priority;
    t.updatedAt = now();
  });
}

/* ───────────────────────── Personal performance ───────────────────────── */

export async function getMyPerformance() {
  const { db, user, company } = memberSession();
  const weekAgo = Date.now() - 7 * DAY;
  const monthAgo = Date.now() - 30 * DAY;
  const companyTickets = db.tickets.filter((t) => t.companyId === company.id);
  const mine = companyTickets.filter((t) => t.assigneeId === user.id);
  const solvedAt = (t) => new Date(t.resolvedAt ?? t.updatedAt).getTime();
  const isSolved = (t) => t.status === 'resolved' || t.status === 'closed';

  const responseOf = (list) => average(list.map((t) => firstResponseMs(db, t)).filter((x) => x !== null));
  const ratingsOf = (list) => list.filter((t) => t.rating).map((t) => t.rating.score);

  const recentMine = mine.filter((t) => new Date(t.createdAt).getTime() >= monthAgo);
  const recentTeam = companyTickets.filter((t) => new Date(t.createdAt).getTime() >= monthAgo);
  const myRatings = ratingsOf(mine);

  return {
    resolvedThisWeek: mine.filter((t) => isSolved(t) && solvedAt(t) >= weekAgo).length,
    openNow: mine.filter((t) => t.status === 'open' || t.status === 'pending').length,
    avgResponseMs: responseOf(recentMine),
    teamAvgResponseMs: responseOf(recentTeam),
    rating: average(myRatings),
    ratingCount: myRatings.length,
    teamRating: average(ratingsOf(companyTickets)),
    recentRatings: mine
      .filter((t) => t.rating)
      .sort((a, b) => b.rating.createdAt.localeCompare(a.rating.createdAt))
      .slice(0, 5)
      .map((t) => ({ id: t.id, number: t.number, subject: t.subject, ...t.rating })),
  };
}
