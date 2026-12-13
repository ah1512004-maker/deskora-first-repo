// Shared role and notification definitions. Every dashboard uses these,
// so roles and notification types are named the same way everywhere.

/** Role identifiers stored on user.role. 'owner', 'admin' and 'agent' existed before and are kept. */
export const ROLES = {
  SUPER_ADMIN: 'super_admin', // Deskora platform staff. No company.
  OWNER: 'owner',             // Company admin who created the workspace (can manage billing).
  ADMIN: 'admin',             // Company admin.
  AGENT: 'agent',             // Support agent.
  CUSTOMER: 'customer',       // A company's customer with a login.
};

/** The four logical roles (role groups) and the dashboard each one lands on. */
export const ROLE_GROUPS = {
  'super-admin': { label: 'Super Admin', roles: [ROLES.SUPER_ADMIN], path: '/app/super-admin' },
  'company-admin': { label: 'Company Admin', roles: [ROLES.OWNER, ROLES.ADMIN], path: '/app/company-admin' },
  agent: { label: 'Support Agent', roles: [ROLES.AGENT], path: '/app/agent' },
  customer: { label: 'Customer', roles: [ROLES.CUSTOMER], path: '/app/customer' },
};

/** Roles that work inside a company workspace (tickets, customers, team…). */
export const STAFF_ROLES = [ROLES.OWNER, ROLES.ADMIN, ROLES.AGENT];

export function roleGroup(role) {
  return Object.keys(ROLE_GROUPS).find((g) => ROLE_GROUPS[g].roles.includes(role)) ?? 'customer';
}

export function dashboardPath(role) {
  return ROLE_GROUPS[roleGroup(role)].path;
}

export function isStaff(role) {
  return STAFF_ROLES.includes(role);
}

/** Notification types. Users can switch each one off in their profile. */
export const NOTIFICATION_TYPES = {
  new_ticket: 'New tickets',
  ticket_assigned: 'Ticket assigned to me',
  ticket_reply: 'New replies',
  ticket_status: 'Ticket status changes',
  ticket_rating: 'Customer ratings',
  quality_flag: 'Quality alerts (AI Quality Supervisor)',
  subscription: 'Subscription and billing',
  platform: 'Platform news',
};

export function defaultPrefs() {
  return {
    notifications: Object.fromEntries(Object.keys(NOTIFICATION_TYPES).map((t) => [t, true])),
    emailDigest: 'daily', // simulated only: no email is sent
    language: 'en',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
  };
}
