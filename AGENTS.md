# AGENTS.md

Users and roles, ticket channels, and what exists now in Deskora (a frontend-only help desk prototype: all data is simulated in the browser). For commands, Git rules and code architecture, see `CLAUDE.md`. For API and data-model details, see `INTEGRATION_GUIDE.md`.

## Users and channels

### Users and roles

Each user has `user.role`. Five role values map to **four role groups**, each with its own dashboard. Always use the constants and helpers in `src/data/roles.js` (`ROLES`, `ROLE_GROUPS`, `roleGroup()`, `dashboardPath()`, `isStaff()`) instead of typing the strings.

| Group | `user.role` | Who | Lands on | Scope |
|---|---|---|---|---|
| `super-admin` | `super_admin` | Deskora platform staff | `/app/super-admin` | Every company; has no `companyId` |
| `company-admin` | `owner`, `admin` | Admin of a subscribing company | `/app/company-admin` | One company |
| `agent` | `agent` | Support employee | `/app/agent` | Their company's tickets |
| `customer` | `customer` | A company's customer with a login | `/app/customer` | Only their own tickets |

Rules enforced in the code:
- **Route guards** (`lib/auth.jsx`): `RequireAuth`, then `RequireGroup(groups)` or `RequireRole(roles)`. A user who opens another role's page is sent to their own dashboard. `/app` redirects through `DashboardRedirect`. Staff pages (`/app/tickets*`, `/app/knowledge*`) allow `company-admin` and `agent`. `/app/settings` is company-admin only. `/app/billing` allows `owner` and `admin`.
- **Data guards**: every API function resolves the session, checks the role, and only reads or writes that user's company (simulated company isolation). Customers never see internal notes. A super admin uses `session(readDb(), [ROLES.SUPER_ADMIN])` or `platformSession()`.
- **Owner vs admin**: both are company admins, but only the `owner` can change billing. The owner always has every permission.
- **Per-company permissions** (Company Admin → Roles & permissions, `companyApi.js`):
  - Each company toggles `PERMISSIONS` keys for `admin` and `agent`, stored in `company.permissions`.
  - The keys are `tickets.viewAll`, `tickets.reply`, `tickets.notes`, `tickets.status`, `tickets.assign`, `customers.manage`, `team.manage`, `reports.view`, `billing.manage`, `settings.manage` and `roles.manage`.
  - Agents default to view, reply, notes and status.
  - `LOCKED_PERMISSIONS` keeps `roles.manage` and `team.manage` always on for admins, so a company can't lock itself out.
- **Platform staff sub-roles** (`platformApi.js` `STAFF_ROLES`): `superadmin`, `support` and `billing`, shown on the Platform users page.
- **Plan gating** (`data/plans.js` `planAllows`): the knowledge base and reports are locked on lower plans. The plan also caps the number of agent seats.
- **Notifications** are per user. Types are listed in `NOTIFICATION_TYPES` (`roles.js`), and users can switch each type off in My profile. Inside `mutate`, use the ready-made `notifyEvents.*` helpers in `api.js`; from pages, use `emitNotification()`.

### Ticket channels

Every ticket has `channel`: `'email' | 'portal' | 'chat'`. The display labels in `lib/format.js` `CHANNEL_LABELS` are Email, Help center and Chat. It records where the request came from and is shown on ticket lists and ticket pages ("via Help center"):
- `portal`: created by a customer in their dashboard (`customerApi.createRequest`) or through the public help center form (`/help/:slug`).
- `email`: created by staff on the New ticket form (`api.createTicket`), plus the welcome ticket.
- `chat`: appears only in seeded demo tickets (`roleData.js`). There is no live chat feature.

Ticket statuses are `open`, `pending` (waiting on the customer), `resolved` and `closed`. Priorities are `low`, `medium`, `high` and `urgent`. Customers can reply until a ticket is `closed` and can rate a `resolved` or `closed` ticket once (1–5 stars). Ratings feed the CSAT numbers on the dashboards.

## What exists now: the four dashboards

Every dashboard lives under `/app/<group>/*` inside the shared `AppLayout`: sidebar from `navFor()`, plus notification bell and account menu. Each `pages/dashboards/<Name>Dashboard.jsx` is a small router whose index is the overview page and whose other routes are the feature pages. Ticket links redirect to the shared staff ticket page `/app/tickets/:id` (`pages/agent/AgentTicket.jsx`). The overviews read live numbers from `data/dashboardApi.js`, which calculates everything from the shared database, so they change as soon as anything changes in any role. Every role also has `/app/profile` and `/app/notifications`.

| Dashboard | Overview shows | Feature pages | Data |
|---|---|---|---|
| **Super Admin** (`pages/admin/AdminDashboard.jsx`) | Total companies, active subscriptions (trials, suspended), total users, monthly revenue (TRY), 6-month revenue chart, subscriptions by plan, platform statistics, newest companies | `pages/platform/`: Companies (add, suspend, details, approve plan-change requests), Subscription plans (create, edit, remove), Platform users (invite, change role, disable), Payments & revenue, Platform settings | `platformApi.js` |
| **Company Admin** (`pages/company/CompanyDashboard.jsx`) | Total tickets (new, unassigned), active agents and seats, customer satisfaction, average first response, tickets per day, open/pending/resolved ring chart, agent performance table, recent tickets, CSV export | `pages/company/`: All tickets, Ticket assignment, Team management, Customers (and their tickets), Roles & permissions, Analytics & reports, Subscription & billing (request plan change), Company settings. Also the knowledge base and help-center settings at `/app/knowledge` and `/app/settings` | `companyApi.js` |
| **Support Agent** (`pages/agent/AgentDashboard.jsx`) | Assigned, pending, resolved (30 days) and urgent tickets, "My queue", personal performance (rank, CSAT, resolution rate, first reply within 4h), tickets solved in the last 7 days | `pages/agent/`: My assigned tickets, My performance. The ticket page has replies, internal notes, status and priority | `agentApi.js` |
| **Customer** (`pages/customer/CustomerDashboard.jsx`) | Help-center style: article search, quick actions, my tickets, open, pending and resolved counts (waiting for rating), recent replies, popular articles | `pages/customer/`: My tickets, Create ticket, one ticket (reply, rate) | `customerApi.js` |

