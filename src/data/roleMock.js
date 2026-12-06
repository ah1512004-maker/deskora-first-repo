// Sample data for the Company Admin, Support Agent and Customer dashboards (UI only).
// Nothing here is saved. Replace with real calls in src/data/api.js later.

const day = (n) => new Date(Date.now() - n * 86_400_000).toISOString();
const hours = (n) => new Date(Date.now() - n * 3_600_000).toISOString();

/* ───────────── Company Admin (owner of a company using Deskora) ───────────── */
export const COMPANY = { name: 'Acme Inc.', plan: 'Growth' };
export const COMPANY_ADMIN = { name: 'Sara Ahmed', color: '#7c3aed', role: 'Company admin' };

export const COMPANY_OVERVIEW = {
  totalTickets: 1284,
  open: 142,
  pending: 58,
  resolved: 1084,
  activeAgents: 12,
  totalAgents: 15,
  csat: 94,
  avgResponse: '1h 42m',
  changes: { tickets: '+9% vs last month', agents: '3 offline now', csat: '+2 pts vs last month', response: '18 min faster' },
};

export const TICKETS_PER_DAY = [
  { label: 'Mon', fullLabel: 'Monday', value: 46 },
  { label: 'Tue', fullLabel: 'Tuesday', value: 58 },
  { label: 'Wed', fullLabel: 'Wednesday', value: 52 },
  { label: 'Thu', fullLabel: 'Thursday', value: 63 },
  { label: 'Fri', fullLabel: 'Friday', value: 49 },
  { label: 'Sat', fullLabel: 'Saturday', value: 21 },
  { label: 'Sun', fullLabel: 'Sunday', value: 17 },
];

export const AGENTS = [
  { name: 'Dana Fares', color: '#0891b2', status: 'online', open: 14, solved: 96, csat: 97, response: '48m' },
  { name: 'Ali Zaid', color: '#16a34a', status: 'online', open: 11, solved: 88, csat: 95, response: '1h 05m' },
  { name: 'Noor Hamdan', color: '#db2777', status: 'away', open: 9, solved: 71, csat: 92, response: '1h 32m' },
  { name: 'Sami Khoury', color: '#ea580c', status: 'online', open: 17, solved: 64, csat: 90, response: '2h 10m' },
  { name: 'Hiba Nasser', color: '#9333ea', status: 'offline', open: 6, solved: 52, csat: 96, response: '1h 15m' },
];

export const COMPANY_RECENT = [
  { number: 1284, subject: 'Cannot reset my password', customer: 'Lina Haddad', agent: 'Dana Fares', priority: 'high', status: 'open', updatedAt: hours(1) },
  { number: 1283, subject: 'Invoice shows the wrong amount', customer: 'Omar Khalil', agent: 'Ali Zaid', priority: 'medium', status: 'pending', updatedAt: hours(3) },
  { number: 1282, subject: 'App crashes when uploading photos', customer: 'Rana Issa', agent: null, priority: 'urgent', status: 'open', updatedAt: hours(4) },
  { number: 1281, subject: 'How do I add a team member?', customer: 'Tariq Mansour', agent: 'Noor Hamdan', priority: 'low', status: 'resolved', updatedAt: hours(7) },
  { number: 1280, subject: 'Order arrived damaged', customer: 'Mona Saleh', agent: 'Sami Khoury', priority: 'high', status: 'pending', updatedAt: day(1) },
];

/* ───────────── Support Agent ───────────── */
export const AGENT = { name: 'Dana Fares', color: '#0891b2', role: 'Support agent', company: 'Acme Inc.' };

export const AGENT_OVERVIEW = {
  assigned: 14,
  pending: 5,
  resolved: 96,
  urgent: 3,
  changes: { assigned: '4 new today', pending: 'Waiting on customer', resolved: 'This month', urgent: 'Reply first' },
};

export const AGENT_QUEUE = [
  { number: 1282, subject: 'App crashes when uploading photos', customer: 'Rana Issa', priority: 'urgent', status: 'open', updatedAt: hours(1), due: 'Due in 30 min' },
  { number: 1278, subject: 'Payment taken twice', customer: 'Khaled Odeh', priority: 'urgent', status: 'open', updatedAt: hours(2), due: 'Due in 1h' },
  { number: 1284, subject: 'Cannot reset my password', customer: 'Lina Haddad', priority: 'high', status: 'open', updatedAt: hours(1), due: 'Due in 3h' },
  { number: 1275, subject: 'Change the email on my account', customer: 'Yousef Nasser', priority: 'medium', status: 'pending', updatedAt: hours(6), due: 'Waiting on customer' },
  { number: 1271, subject: 'Export my data to Excel', customer: 'Sara Ahmed', priority: 'low', status: 'open', updatedAt: day(1), due: 'Due tomorrow' },
  { number: 1269, subject: 'Discount code not working', customer: 'Atlas Travel', priority: 'medium', status: 'pending', updatedAt: day(2), due: 'Waiting on customer' },
];

export const AGENT_SOLVED_WEEK = [
  { label: 'Mon', fullLabel: 'Monday', value: 6 },
  { label: 'Tue', fullLabel: 'Tuesday', value: 9 },
  { label: 'Wed', fullLabel: 'Wednesday', value: 7 },
  { label: 'Thu', fullLabel: 'Thursday', value: 11 },
  { label: 'Fri', fullLabel: 'Friday', value: 8 },
  { label: 'Sat', fullLabel: 'Saturday', value: 3 },
  { label: 'Sun', fullLabel: 'Sunday', value: 0 },
];

export const AGENT_PERFORMANCE = {
  csat: 97,
  firstResponse: '48m',
  resolutionRate: 89,
  slaMet: 94,
  rank: '1st of 15 agents',
};

/* ───────────── Customer ───────────── */
export const CUSTOMER = { name: 'Lina Haddad', email: 'lina@novaretail.com', color: '#db2777', company: 'Acme Inc.' };

export const CUSTOMER_TICKETS = [
  { number: 1284, subject: 'Cannot reset my password', status: 'open', updatedAt: hours(1), agent: 'Dana Fares' },
  { number: 1266, subject: 'Where is my order #A-5521?', status: 'pending', updatedAt: day(1), agent: 'Ali Zaid' },
  { number: 1251, subject: 'Wrong size delivered', status: 'pending', updatedAt: day(3), agent: 'Sami Khoury' },
  { number: 1230, subject: 'Change my delivery address', status: 'resolved', updatedAt: day(6), agent: 'Noor Hamdan' },
  { number: 1194, subject: 'Refund for canceled order', status: 'resolved', updatedAt: day(14), agent: 'Dana Fares' },
  { number: 1150, subject: 'How do I use a gift card?', status: 'closed', updatedAt: day(30), agent: 'Ali Zaid' },
];

export const CUSTOMER_REPLIES = [
  { ticket: 1284, from: 'Dana Fares', role: 'agent', body: 'Hi Lina, I sent you a new reset link. It works for 30 minutes. Let me know if it still fails.', at: hours(1) },
  { ticket: 1266, from: 'Ali Zaid', role: 'agent', body: 'Your order left our warehouse today. Here is the tracking number: TRK-88214.', at: day(1) },
  { ticket: 1251, from: 'Sami Khoury', role: 'agent', body: 'Sorry about that! Could you send a photo of the label so we can arrange the exchange?', at: day(3) },
];

export const HELP_TOPICS = [
  { title: 'Orders & delivery', text: 'Track orders, change addresses and delivery times.' },
  { title: 'Payments & refunds', text: 'Invoices, refunds, gift cards and payment methods.' },
  { title: 'Your account', text: 'Passwords, email, privacy and notifications.' },
];
