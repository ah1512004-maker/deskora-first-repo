// Demo data: one company ("Acme Cloud") with a team, customers, tickets,
// articles and invoices. Dates are relative to "now" so the demo always looks fresh.

import { hashPassword } from './store.js';
import { periodTotal } from './plans.js';
import { ROLES, defaultPrefs } from './roles.js';

const DAY = 86_400_000;
const HOUR = 3_600_000;

export const DEMO_LOGIN = { email: 'demo@deskora.app', password: 'demo1234' };

/** One demo account per logical role. All use the same password. */
export const DEMO_ACCOUNTS = [
  { group: 'super-admin', label: 'Super Admin', name: 'Sara Haddad', email: 'super@deskora.app', password: 'demo1234' },
  { group: 'company-admin', label: 'Company Admin', name: 'Maya Chen', email: 'demo@deskora.app', password: 'demo1234' },
  { group: 'agent', label: 'Support Agent', name: 'Lena Fischer', email: 'lena@acmecloud.example', password: 'demo1234' },
  { group: 'customer', label: 'Customer', name: 'Jordan Blake', email: 'jordan@northwind.example', password: 'demo1234' },
];

export async function buildSeed() {
  const now = Date.now();
  const iso = (msAgo) => new Date(now - msAgo).toISOString();
  const password = await hashPassword(DEMO_LOGIN.password);

  const companyId = 'co_acme';
  const company = {
    id: companyId,
    name: 'Acme Cloud',
    slug: 'acme',
    supportEmail: 'support@acmecloud.example',
    brandColor: '#7c3aed',
    plan: 'growth',
    cycle: 'monthly',
    status: 'active',
    trialEndsAt: iso(40 * DAY),
    currentPeriodEnd: new Date(now + 18 * DAY).toISOString(),
    card: { brand: 'Visa', last4: '4242', exp: '08/29', name: 'Maya Chen' },
    nextTicketNumber: 1015,
    createdAt: iso(55 * DAY),
  };

  const users = [
    { id: 'u_maya', name: 'Maya Chen', email: DEMO_LOGIN.email, role: 'owner', color: '#7c3aed' },
    { id: 'u_omar', name: 'Omar Haddad', email: 'omar@acmecloud.example', role: 'admin', color: '#2f6f8f' },
    { id: 'u_lena', name: 'Lena Fischer', email: 'lena@acmecloud.example', role: 'agent', color: '#6b5b95' },
  ].map((u) => ({ ...u, companyId, password, status: 'active', createdAt: iso(50 * DAY) }));

  const customers = [
    ['Jordan Blake', 'jordan@northwind.example', 'Northwind'],
    ['Priya Nair', 'priya@lumen.example', 'Lumen Labs'],
    ['Sam Okafor', 'sam@brightpath.example', 'BrightPath'],
    ['Elena Rossi', 'elena@verde.example', 'Verde Studio'],
    ['Kenji Watanabe', 'kenji@orbit.example', 'Orbit Retail'],
    ['Fatima Zahra', 'fatima@sahel.example', 'Sahel Foods'],
    ['Lucas Martin', 'lucas@pixelforge.example', 'PixelForge'],
    ['Aisha Bello', 'aisha@kora.example', 'Kora Health'],
  ].map(([name, email, org], i) => ({
    id: `c_${i + 1}`,
    companyId,
    name,
    email,
    org,
    createdAt: iso((30 - i) * DAY),
  }));

  // [subject, customer, status, priority, assignee, channel, ageHours, tags, conversation]
  const ticketSpecs = [
    ['Cannot log in after password reset', 0, 'open', 'urgent', 'u_omar', 'email', 2, ['login'], [
      ['c', 'I reset my password an hour ago and now the login page says "invalid credentials" every time. Our whole team is locked out.'],
    ]],
    ['Invoice shows the wrong company address', 1, 'open', 'medium', null, 'portal', 5, ['billing'], [
      ['c', 'Our latest invoice still lists our old office. Can you update it to 12 Harbour Street, Leeds?'],
    ]],
    ['Export to CSV is missing the date column', 2, 'pending', 'medium', 'u_lena', 'email', 26, ['export', 'bug'], [
      ['c', 'When I export my reports to CSV the "created" date column is empty.'],
      ['a', 'Thanks Sam! I can reproduce this. Could you tell me which browser you use so I can pass it to our engineers?', 'u_lena'],
      ['n', 'Reproduced on Firefox only. Filed as ENG-482.', 'u_lena'],
    ]],
    ['How do I add a second admin?', 3, 'resolved', 'low', 'u_maya', 'chat', 50, ['account'], [
      ['c', 'Is it possible to have two admins on one workspace?'],
      ['a', 'Yes! Go to Settings → Team, click "Invite member" and pick the Admin role.', 'u_maya'],
      ['c', 'Perfect, that worked. Thank you!'],
    ]],
    ['API rate limit too low for our sync job', 4, 'open', 'high', 'u_omar', 'email', 9, ['api'], [
      ['c', 'Our nightly sync hits the 429 limit after about 2,000 requests. Can the limit be raised for our account?'],
    ]],
    ['Request: dark mode for the dashboard', 5, 'pending', 'low', 'u_lena', 'portal', 74, ['feature-request'], [
      ['c', 'Our night shift would love a dark mode.'],
      ['a', 'Great idea, Fatima. I have added your vote to the request. We will update you when it ships.', 'u_lena'],
    ]],
    ['Charged twice this month', 6, 'open', 'urgent', null, 'email', 1, ['billing'], [
      ['c', 'I see two charges of ₺3,897 on my card statement for this month. Please refund one.'],
    ]],
    ['Webhook deliveries failing with 500', 7, 'open', 'high', 'u_maya', 'email', 20, ['api', 'bug'], [
      ['c', 'Since yesterday, every webhook to our endpoint returns 500 in your delivery log.'],
      ['n', 'Their endpoint changed TLS config. Checking on our side too.', 'u_maya'],
    ]],
    ['Change the email on my account', 0, 'closed', 'low', 'u_lena', 'portal', 140, ['account'], [
      ['c', 'Please change my login email to jordan.blake@northwind.example.'],
      ['a', 'Done! You can log in with the new email now.', 'u_lena'],
    ]],
    ['Mobile app crashes on upload', 1, 'resolved', 'high', 'u_omar', 'chat', 98, ['mobile', 'bug'], [
      ['c', 'The iOS app closes when I try to upload a photo larger than 10 MB.'],
      ['a', 'This is fixed in version 3.4.1, which is now in the App Store. Please update and let us know.', 'u_omar'],
    ]],
    ['Can we get a custom domain for the help center?', 2, 'open', 'medium', null, 'portal', 30, ['feature-request'], [
      ['c', 'We would like help.brightpath.example to point to our help center.'],
    ]],
    ['Two-factor codes arriving late', 3, 'pending', 'medium', 'u_maya', 'email', 44, ['login'], [
      ['c', 'SMS codes take 3–4 minutes to arrive, which is longer than they stay valid.'],
      ['a', 'Sorry about that, Elena. Could you switch to an authenticator app in the meantime? We are checking with our SMS provider.', 'u_maya'],
    ]],
    ['Import from spreadsheet skipped rows', 4, 'resolved', 'medium', 'u_lena', 'email', 120, ['import'], [
      ['c', 'Only 180 of my 200 rows were imported.'],
      ['a', 'The 20 skipped rows had an empty email column. Fill those in and re-import them, and they will go through.', 'u_lena'],
    ]],
    ['Upgrade to annual billing', 5, 'closed', 'low', 'u_maya', 'chat', 160, ['billing'], [
      ['c', 'How can we switch to yearly billing?'],
      ['a', 'You can switch on the Billing page. I have done it for you, and the change applies from your next renewal.', 'u_maya'],
    ]],
  ];

  const tickets = [];
  const messages = [];
  ticketSpecs.forEach(([subject, ci, status, priority, assigneeId, channel, ageH, tags, convo], i) => {
    const id = `t_${i + 1}`;
    const createdMs = ageH * HOUR;
    convo.forEach(([kind, body, authorId], j) => {
      const at = Math.max(createdMs - j * Math.min(4 * HOUR, createdMs / (convo.length + 1)), 0);
      messages.push({
        id: `m_${i + 1}_${j + 1}`,
        ticketId: id,
        authorType: kind === 'c' ? 'customer' : 'agent',
        authorId: kind === 'c' ? customers[ci].id : authorId,
        body,
        internal: kind === 'n',
        createdAt: iso(at),
      });
    });
    const lastAt = messages.filter((m) => m.ticketId === id).at(-1).createdAt;
    tickets.push({
      id,
      companyId,
      number: 1001 + i,
      subject,
      status,
      priority,
      customerId: customers[ci].id,
      assigneeId,
      channel,
      tags,
      createdAt: iso(createdMs),
      updatedAt: lastAt,
    });
  });

  const articles = [
    ['Getting started with Acme Cloud', 'Getting started', 'Welcome! This guide walks you through creating your workspace, inviting your team and connecting your first data source.\n\n1. Sign in and open Settings.\n2. Invite teammates from the Team page.\n3. Connect a data source from Integrations.\n\nThat is it. You are ready to go.'],
    ['Resetting your password', 'Account', 'Click "Forgot password" on the login page and enter your email. You will receive a reset link that is valid for 30 minutes.\n\nIf the email does not arrive, check your spam folder or contact us.'],
    ['Understanding your invoice', 'Billing', 'Invoices are issued on the first day of each billing period. Each invoice lists the plan, the number of seats and any credits.\n\nYou can download past invoices from Settings → Billing.'],
    ['Setting up webhooks', 'Developers', 'Webhooks send an HTTP POST to your endpoint when events happen.\n\nYour endpoint must answer with a 2xx status within 10 seconds. Failed deliveries are retried 5 times with exponential back-off.'],
    ['API rate limits', 'Developers', 'Each workspace can make 2,000 requests per minute. Responses include X-RateLimit-Remaining so you can slow down before you hit the limit.\n\nNeed more? Contact support to discuss a higher limit.'],
  ].map(([title, category, body], i) => ({
    id: `a_${i + 1}`,
    companyId,
    title,
    category,
    body,
    status: i === 4 ? 'draft' : 'published',
    views: [412, 268, 133, 97, 0][i],
    authorId: 'u_maya',
    updatedAt: iso((i + 2) * DAY),
  }));

  const invoices = [3, 2, 1].map((monthsAgo, i) => ({
    id: `inv_${i + 1}`,
    companyId,
    number: `DSK-${String(1001 + i)}`,
    plan: 'growth',
    cycle: 'monthly',
    seats: 3,
    amount: periodTotal('growth', 'monthly', 3),
    status: 'paid',
    date: new Date(now - monthsAgo * 30 * DAY + 18 * DAY).toISOString(),
  }));

  return upgradeSeed({
    companies: [company],
    users,
    customers,
    tickets,
    messages,
    articles,
    invoices,
  });
}

/**
 * Adds collections and demo accounts that newer versions need, without
 * deleting anything. Runs on every start, so data saved by older versions
 * keeps working.
 */
export async function upgradeSeed(db) {
  const now = Date.now();
  const iso = (msAgo) => new Date(now - msAgo).toISOString();
  const password = await hashPassword(DEMO_LOGIN.password);
  db.meta ??= {};
  db.notifications ??= [];
  db.passwordResets ??= [];
  db.contactMessages ??= [];
  db.users.forEach((u) => { u.prefs ??= defaultPrefs(); });
  // How many tickets each Acme agent has answered per topic (AI ticket routing uses this).
  // Kept by agent id because u_deniz is added later by roleData.js.
  db.agentTopics ??= {
    u_lena: { Technical: 18, Account: 11, General: 6, Billing: 3 },
    u_deniz: { Billing: 15, Account: 11, Technical: 4, General: 2 },
  };

  if (!db.users.some((u) => u.id === 'u_super')) {
    db.users.push({
      id: 'u_super', companyId: null, name: 'Sara Haddad', email: 'super@deskora.app', password,
      role: ROLES.SUPER_ADMIN, status: 'active', color: '#4338ca', prefs: defaultPrefs(), createdAt: iso(90 * DAY),
    });
  }
  const acme = db.companies.find((c) => c.id === 'co_acme');
  const jordan = db.customers.find((c) => c.id === 'c_1');
  if (acme && jordan && !db.users.some((u) => u.id === 'u_cust_jordan')) {
    db.users.push({
      id: 'u_cust_jordan', companyId: acme.id, customerId: jordan.id, name: jordan.name, email: jordan.email, password,
      role: ROLES.CUSTOMER, status: 'active', color: '#0f766e', prefs: defaultPrefs(), createdAt: jordan.createdAt,
    });
  }

  // Ratings live on the ticket: ticket.rating = { score, comment, createdAt }.
  // Older saved data kept them in a separate db.ratings list: move them onto the tickets.
  if (Array.isArray(db.ratings)) {
    db.ratings.forEach((r) => {
      const t = db.tickets.find((x) => x.id === r.ticketId);
      if (t && !t.rating) t.rating = { score: r.score, comment: r.comment ?? '', createdAt: r.createdAt };
    });
    delete db.ratings;
  }
  if (acme && !db.meta.ratingsSeeded) {
    [['t_4', 5, 'Quick and clear answer, thanks!'], ['t_10', 4, 'Fixed after the update.'], ['t_13', 3, '']].forEach(([ticketId, score, comment], i) => {
      const t = db.tickets.find((x) => x.id === ticketId);
      if (t && !t.rating) t.rating = { score, comment, createdAt: iso((20 + i * 30) * HOUR) };
    });
    db.meta.ratingsSeeded = true;
  }

  if (!db.meta.notificationsSeeded) {
    const n = (userId, companyId, type, title, body, link, hoursAgo, read = false) => db.notifications.push({
      id: `n_seed_${db.notifications.length + 1}`, userId, companyId, type, title, body, link, read, createdAt: iso(hoursAgo * HOUR),
    });
    if (acme) {
      n('u_maya', acme.id, 'new_ticket', 'New ticket #1007', 'Lucas Martin: Charged twice this month', '/app/tickets/t_7', 1);
      n('u_maya', acme.id, 'ticket_rating', 'New rating: 5 ★', 'Priya Nair rated ticket #1004', '/app/tickets/t_4', 18);
      n('u_maya', acme.id, 'subscription', 'Payment received', 'Your Growth plan was renewed.', '/app/billing', 300, true);
      n('u_lena', acme.id, 'ticket_assigned', 'Ticket #1003 assigned to you', 'Export to CSV is missing the date column', '/app/tickets/t_3', 26);
      n('u_lena', acme.id, 'ticket_reply', 'New reply on #1006', 'Fatima Zahra replied to "Request: dark mode"', '/app/tickets/t_6', 5);
      n('u_cust_jordan', acme.id, 'ticket_status', 'Request #1009 was closed', 'Change the email on my account', '/app/customer/tickets/t_9', 120, true);
      n('u_cust_jordan', acme.id, 'ticket_reply', 'Acme Cloud is working on #1001', 'Your request "Cannot log in after password reset" is being handled.', '/app/customer/tickets/t_1', 1);
    }
    n('u_super', null, 'platform', 'New company signed up', 'Acme Cloud started on the Growth plan.', '/app/super-admin/companies/co_acme', 1300, true);
    n('u_super', null, 'platform', 'Welcome to the platform console', 'Review companies, plans, users and payments from the side menu.', '/app/super-admin', 2);
    db.meta.notificationsSeeded = true;
  }
  return db;
}
