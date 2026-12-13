// Customer data functions. A customer only ever sees their own tickets,
// and internal notes from the team are NEVER returned here.

import { readDb, mutate, uid, getSessionUserId } from './store.js';
import { notifyEvents, routeTicketWithAI } from './api.js';
import { ROLES } from './roles.js';
import {
  ensureRoleData, customerSession, fail, clean, now, byNewest, ticketThread, cleanAttachments, TICKET_CATEGORIES,
} from './roleData.js';

/** The logged-in customer and their company, or null. */
export async function getCustomerMe() {
  ensureRoleData();
  const db = readDb();
  const user = db?.users.find((u) => u.id === getSessionUserId() && u.status === 'active' && u.role === ROLES.CUSTOMER);
  const customer = user && db.customers.find((c) => c.id === user.customerId);
  if (!customer) return null;
  const company = db.companies.find((c) => c.id === customer.companyId);
  return { customer, company: { id: company.id, name: company.name, slug: company.slug } };
}

export async function listMyRequests({ status = 'all' } = {}) {
  const { db, customer } = customerSession();
  return db.tickets
    .filter((t) => t.customerId === customer.id)
    .filter((t) => status === 'all' || t.status === status)
    .map((t) => {
      const last = ticketThread(db, t.id, { includeNotes: false }).at(-1);
      return {
        id: t.id, number: t.number, subject: t.subject, status: t.status, category: t.category ?? 'General',
        createdAt: t.createdAt,
        // "Last update" is the last thing the customer can see, not an internal note.
        lastUpdate: last?.createdAt ?? t.createdAt,
        lastFromTeam: last ? !last.fromCustomer : false,
        needsRating: (t.status === 'resolved' || t.status === 'closed') && !t.rating,
      };
    })
    .sort(byNewest('lastUpdate'));
}

export async function createRequest({ subject, category, description, attachments }) {
  const { user, customer } = customerSession();
  if (!clean(subject)) fail('Add a subject.');
  if (clean(subject).length > 120) fail('Keep the subject under 120 characters.');
  if (!TICKET_CATEGORIES.includes(category)) fail('Choose a category.');
  if (clean(description).length < 10) fail('Describe the problem in at least 10 characters.');
  const files = cleanAttachments(attachments);
  const created = mutate((db) => {
    const co = db.companies.find((c) => c.id === customer.companyId);
    const ticket = {
      id: uid('t'), companyId: co.id, number: co.nextTicketNumber++, subject: clean(subject), status: 'open', priority: 'medium',
      category, customerId: customer.id, assigneeId: null, channel: 'portal', tags: [], createdAt: now(), updatedAt: now(),
    };
    db.tickets.push(ticket);
    db.messages.push({
      id: uid('m'), ticketId: ticket.id, authorType: 'customer', authorId: customer.id, body: clean(description),
      internal: false, attachments: files, createdAt: now(),
    });
    notifyEvents.newTicket(db, ticket, user.id);
    return { id: ticket.id, number: ticket.number };
  });
  await routeTicketWithAI(created.id, `${clean(subject)}\n${clean(description)}`);
  return created;
}

function myTicket(db, customer, id) {
  const t = db.tickets.find((x) => x.id === id && x.customerId === customer.id);
  if (!t) fail('We could not find this ticket.');
  return t;
}

export async function getMyRequest(id) {
  const { db, customer, company } = customerSession();
  const t = myTicket(db, customer, id);
  const thread = ticketThread(db, id, { includeNotes: false });
  const assignee = db.users.find((u) => u.id === t.assigneeId);
  return {
    ticket: {
      id: t.id, number: t.number, subject: t.subject, status: t.status, priority: t.priority, category: t.category ?? 'General',
      createdAt: t.createdAt, rating: t.rating ?? null, agentName: assignee?.name ?? null,
    },
    description: thread.find((m) => m.fromCustomer)?.body ?? '',
    thread,
    companyName: company.name,
    canReply: t.status !== 'closed',
    canRate: (t.status === 'resolved' || t.status === 'closed') && !t.rating,
  };
}

/** The customer's message goes into the same conversation the agent sees. Files alone are fine too. */
export async function replyToMyRequest(id, { body, attachments }) {
  const { customer } = customerSession();
  const files = cleanAttachments(attachments);
  if (!clean(body) && files.length === 0) fail('Write a message or attach a file.');
  mutate((db) => {
    const t = myTicket(db, customer, id);
    if (t.status === 'closed') fail('This ticket is closed. Please create a new ticket.');
    db.messages.push({
      id: uid('m'), ticketId: id, authorType: 'customer', authorId: customer.id, body: clean(body),
      internal: false, attachments: files, createdAt: now(),
    });
    // A new message from the customer needs the team's attention again.
    t.status = 'open';
    delete t.resolvedAt;
    t.updatedAt = now();
    notifyEvents.customerReplied(db, t);
  });
}

/** Rating from 1 to 5 after the ticket is solved. It feeds the company's satisfaction score. */
export async function rateMyRequest(id, { score, comment }) {
  const { customer } = customerSession();
  const s = Number(score);
  if (!Number.isInteger(s) || s < 1 || s > 5) fail('Choose a rating from 1 to 5 stars.');
  if (clean(comment).length > 500) fail('Keep the comment under 500 characters.');
  mutate((db) => {
    const t = myTicket(db, customer, id);
    if (t.status !== 'resolved' && t.status !== 'closed') fail('You can rate a ticket once it is resolved.');
    if (t.rating) fail('You already rated this ticket.');
    t.rating = { score: s, comment: clean(comment), createdAt: now() };
    notifyEvents.ticketRated(db, t, s);
  });
}
