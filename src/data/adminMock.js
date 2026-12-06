// Sample data for the Super Admin dashboard (UI only).
// Nothing here is saved or connected yet. When the backend is ready,
// replace these with real API calls in src/data/api.js.

export const ADMIN_USER = { name: 'Admin', email: 'admin@deskora.app', color: '#6d28d9' };

export const OVERVIEW = {
  totalCompanies: 248,
  activeSubscriptions: 196,
  totalUsers: 3412,
  monthlyRevenue: 48720,
  changes: { companies: '+12 this month', subscriptions: '79% of companies', users: '+184 this month', revenue: '+8.4% vs last month' },
};

export const REVENUE_BY_MONTH = [
  { label: 'Jul', fullLabel: 'July 2026', value: 31200 },
  { label: 'Aug', fullLabel: 'August 2026', value: 34800 },
  { label: 'Sep', fullLabel: 'September 2026', value: 37950 },
  { label: 'Oct', fullLabel: 'October 2026', value: 41300 },
  { label: 'Nov', fullLabel: 'November 2026', value: 44940 },
  { label: 'Dec', fullLabel: 'December 2026', value: 48720 },
];

export const PLAN_SPLIT = [
  { plan: 'Starter', companies: 92, color: '#c4b5fd' },
  { plan: 'Growth', companies: 74, color: '#8b5cf6' },
  { plan: 'Business', companies: 30, color: '#5b21b6' },
];

export const PLATFORM_STATS = [
  { label: 'Tickets this month', value: '61,284' },
  { label: 'Avg. first response', value: '2h 14m' },
  { label: 'Trials running', value: '27' },
  { label: 'Churn rate', value: '2.1%' },
];

export const COMPANIES = [
  { id: 'c1', name: 'Acme Inc.', owner: 'Sara Ahmed', email: 'sara@acme.com', plan: 'Business', users: 48, status: 'active', joined: '2026-02-14', mrr: 3792 },
  { id: 'c2', name: 'Brightline', owner: 'Omar Khalil', email: 'omar@brightline.io', plan: 'Growth', users: 17, status: 'active', joined: '2026-04-03', mrr: 663 },
  { id: 'c3', name: 'Nova Retail', owner: 'Lina Haddad', email: 'lina@novaretail.com', plan: 'Starter', users: 3, status: 'trialing', joined: '2026-11-28', mrr: 0 },
  { id: 'c4', name: 'Pixel Studio', owner: 'Yousef Nasser', email: 'yousef@pixel.studio', plan: 'Growth', users: 9, status: 'active', joined: '2026-06-19', mrr: 351 },
  { id: 'c5', name: 'GreenCart', owner: 'Mona Saleh', email: 'mona@greencart.co', plan: 'Starter', users: 2, status: 'canceled', joined: '2026-03-08', mrr: 0 },
  { id: 'c6', name: 'Swift Logistics', owner: 'Khaled Odeh', email: 'khaled@swiftlog.com', plan: 'Business', users: 63, status: 'active', joined: '2026-01-22', mrr: 4977 },
  { id: 'c7', name: 'Bloom Health', owner: 'Rana Issa', email: 'rana@bloomhealth.org', plan: 'Growth', users: 21, status: 'past_due', joined: '2026-05-11', mrr: 819 },
  { id: 'c8', name: 'Atlas Travel', owner: 'Tariq Mansour', email: 'tariq@atlastravel.com', plan: 'Starter', users: 3, status: 'active', joined: '2026-09-30', mrr: 45 },
];

export const PLATFORM_USERS = [
  { id: 'u1', name: 'Sara Ahmed', email: 'sara@acme.com', company: 'Acme Inc.', role: 'Owner', status: 'active', lastActive: '2 min ago', color: '#7c3aed' },
  { id: 'u2', name: 'Omar Khalil', email: 'omar@brightline.io', company: 'Brightline', role: 'Owner', status: 'active', lastActive: '1 hour ago', color: '#2563eb' },
  { id: 'u3', name: 'Dana Fares', email: 'dana@acme.com', company: 'Acme Inc.', role: 'Admin', status: 'active', lastActive: '3 hours ago', color: '#0891b2' },
  { id: 'u4', name: 'Lina Haddad', email: 'lina@novaretail.com', company: 'Nova Retail', role: 'Owner', status: 'invited', lastActive: 'Never', color: '#db2777' },
  { id: 'u5', name: 'Ali Zaid', email: 'ali@swiftlog.com', company: 'Swift Logistics', role: 'Agent', status: 'active', lastActive: 'Yesterday', color: '#16a34a' },
  { id: 'u6', name: 'Mona Saleh', email: 'mona@greencart.co', company: 'GreenCart', role: 'Owner', status: 'suspended', lastActive: '3 weeks ago', color: '#ea580c' },
  { id: 'u7', name: 'Rana Issa', email: 'rana@bloomhealth.org', company: 'Bloom Health', role: 'Owner', status: 'active', lastActive: '5 hours ago', color: '#9333ea' },
];

export const PAYMENTS = [
  { id: 'INV-20412', company: 'Swift Logistics', plan: 'Business', amount: 4977, method: 'Visa •••• 4242', status: 'paid', date: '2026-12-01' },
  { id: 'INV-20411', company: 'Acme Inc.', plan: 'Business', amount: 3792, method: 'Mastercard •••• 5100', status: 'paid', date: '2026-12-01' },
  { id: 'INV-20410', company: 'Bloom Health', plan: 'Growth', amount: 819, method: 'Visa •••• 1881', status: 'failed', date: '2026-11-30' },
  { id: 'INV-20409', company: 'Brightline', plan: 'Growth', amount: 663, method: 'Visa •••• 4242', status: 'paid', date: '2026-11-28' },
  { id: 'INV-20408', company: 'Pixel Studio', plan: 'Growth', amount: 351, method: 'Amex •••• 0005', status: 'paid', date: '2026-11-25' },
  { id: 'INV-20407', company: 'GreenCart', plan: 'Starter', amount: 30, method: 'Visa •••• 3220', status: 'refunded', date: '2026-11-20' },
  { id: 'INV-20406', company: 'Atlas Travel', plan: 'Starter', amount: 45, method: 'Mastercard •••• 4444', status: 'paid', date: '2026-11-18' },
];

export const STATUS_TONE = {
  active: 'good', paid: 'good',
  trialing: 'info', invited: 'info',
  past_due: 'warn', refunded: 'neutral',
  canceled: 'neutral', suspended: 'critical', failed: 'critical',
};

export const STATUS_TEXT = {
  active: 'Active', paid: 'Paid', trialing: 'Trial', invited: 'Invited', past_due: 'Past due',
  refunded: 'Refunded', canceled: 'Canceled', suspended: 'Suspended', failed: 'Failed',
};
