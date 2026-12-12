# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Deskora is a frontend-only prototype of a SaaS help desk: companies subscribe, then their team answers customer tickets. It is a university team project (branches `hassan`, `ahmed`, `Anas`). The stack is React 19, Vite 8, react-router-dom 7 and lucide-react. **There is no backend, no tests and no linter.** All data lives in one localStorage "database", and login, roles, permissions and payments are simulated in the browser, not real security.

`INTEGRATION_GUIDE.md` is the team's detailed reference: API function tables, data model fields, notification events and the shared component list. Read it before adding data functions or pages. `README.md` is the beginner-level guide.

## Commands

```bash
npm install        # once, and again whenever package.json changes
npm run dev        # http://localhost:5173 (hash routes: /#/app/agent ...)
npm run build      # vite single-file build, then copies dist/index.html -> view/index.html
```

To verify a change: `npm run build` (catches import and syntax errors), then open the pages in `npm run dev` as each affected role, in dark mode and at phone width.

Demo logins (password `demo1234`, also one-click on the login page and at `#/roles`):

| Role | Email |
|---|---|
| Super Admin | `super@deskora.app` |
| Company Admin (owner of Acme Cloud) | `demo@deskora.app` |
| Support Agent | `lena@acmecloud.example` |
| Customer | `jordan@northwind.example` |

If demo data is stale, use Settings → Reset all data, or clear localStorage.

## Git rules

- **Never commit, merge or push to `main`.** Work only on your own branch and push only to it (this checkout: `git push origin hassan:hassan`). Work reaches `main` only when teammates merge it, through a Pull Request or the `integration` branch. Local `.git/hooks` block commits and pushes to `main`.
- Bring `main` into the branch with `git fetch origin` then `git merge origin/main`.
- **Run `npm run build` before every commit** and commit the regenerated `view/index.html`; reviewers double-click it. Never edit it by hand. On a merge conflict in it, rebuild and commit.
- Shared files need a heads-up to the team and only small, additive edits: `App.jsx`, `AppLayout.jsx`, `styles.css`, `api.js`, `seed.js`, `roles.js`, `ui.jsx`. Don't add npm packages without asking.

## Users and roles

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

## Ticket channels

Every ticket has `channel`: `'email' | 'portal' | 'chat'`. The display labels in `lib/format.js` `CHANNEL_LABELS` are Email, Help center and Chat. It records where the request came from and is shown on ticket lists and ticket pages ("via Help center"):
- `portal`: created by a customer in their dashboard (`customerApi.createRequest`) or through the public help center form (`/help/:slug`).
- `email`: created by staff on the New ticket form (`api.createTicket`), plus the welcome ticket.
- `chat`: appears only in seeded demo tickets (`roleData.js`). There is no live chat feature.

Ticket statuses are `open`, `pending` (waiting on the customer), `resolved` and `closed`. Priorities are `low`, `medium`, `high` and `urgent`. Customers can reply until a ticket is `closed` and can rate a `resolved` or `closed` ticket once (1–5 stars). Ratings feed the CSAT numbers on the dashboards.

## The four dashboards

Every dashboard lives under `/app/<group>/*` inside the shared `AppLayout`: sidebar from `navFor()`, plus notification bell and account menu. Each `pages/dashboards/<Name>Dashboard.jsx` is a small router whose index is the overview page and whose other routes are the feature pages. Ticket links redirect to the shared staff ticket page `/app/tickets/:id` (`pages/agent/AgentTicket.jsx`). The overviews read live numbers from `data/dashboardApi.js`, which calculates everything from the shared database, so they change as soon as anything changes in any role. Every role also has `/app/profile` and `/app/notifications`.

| Dashboard | Overview shows | Feature pages | Data |
|---|---|---|---|
| **Super Admin** (`pages/admin/AdminDashboard.jsx`) | Total companies, active subscriptions (trials, suspended), total users, monthly revenue (TRY), 6-month revenue chart, subscriptions by plan, platform statistics, newest companies | `pages/platform/`: Companies (add, suspend, details, approve plan-change requests), Subscription plans (create, edit, remove), Platform users (invite, change role, disable), Payments & revenue, Platform settings | `platformApi.js` |
| **Company Admin** (`pages/company/CompanyDashboard.jsx`) | Total tickets (new, unassigned), active agents and seats, customer satisfaction, average first response, tickets per day, open/pending/resolved ring chart, agent performance table, recent tickets, CSV export | `pages/company/`: All tickets, Ticket assignment, Team management, Customers (and their tickets), Roles & permissions, Analytics & reports, Subscription & billing (request plan change), Company settings. Also the knowledge base and help-center settings at `/app/knowledge` and `/app/settings` | `companyApi.js` |
| **Support Agent** (`pages/agent/AgentDashboard.jsx`) | Assigned, pending, resolved (30 days) and urgent tickets, "My queue", personal performance (rank, CSAT, resolution rate, first reply within 4h), tickets solved in the last 7 days | `pages/agent/`: My assigned tickets, My performance. The ticket page has replies, internal notes, status and priority | `agentApi.js` |
| **Customer** (`pages/customer/CustomerDashboard.jsx`) | Help-center style: article search, quick actions, my tickets, open, pending and resolved counts (waiting for rating), recent replies, popular articles | `pages/customer/`: My tickets, Create ticket, one ticket (reply, rate) | `customerApi.js` |

## Data layer

- `data/store.js`: localStorage database under the key `deskora_db_v2`, with `mutate()` (read, change, save) and a change-event bus that also listens to other tabs.
- `data/api.js`: the original shared API (auth, tickets, customers, team, knowledge base, billing, help center, notifications). Every function is `async` and throws `ApiError` with a user-facing message.
- Role API files are `platformApi.js`, `companyApi.js`, `agentApi.js`, `customerApi.js` and `dashboardApi.js`. They are built on the helpers in `roleData.js` (`platformSession`, `memberSession`, `customerSession`, ticket decoration). The first time it runs, `roleData.js` also adds more companies, staff, ratings and invoices to the seed.
- Pages never touch storage. They call API functions through `useQuery(fn, deps)`, which re-runs automatically on any database change, and `useAction` for writes (`busy`/`error`). Show results with `useToast()`.
- To change the data shape, add new fields with defaults in `upgradeSeed()` in `seed.js` (for example `db.ratings ??= []`). Never rename or remove existing fields: teammates' saved data depends on them.
- Money is in Turkish lira (`formatMoney` in `plans.js`). `DashboardUi.money()` uses the same formatter.

## Routing and leftovers

- `/` and `/login` show the login page, and the marketing landing page is at `/home`. `/roles` (`pages/DemoRoles.jsx`) logs in as a demo role without a password.
- `App.jsx` `LEGACY` redirects the old branch addresses (`/admin`, `/company`, `/agent`, `/customer`, `/platform`, `/portal`) to `/app/...`. `view/dashboards.html` links to the `/app/...` dashboards.
- **Unused leftovers:** these files are no longer reached by any route. Don't build on them; use `/app/...` and the role APIs.
  - Layouts: `components/AdminLayout.jsx`, `components/DashboardRoleLayout.jsx`, `components/RoleLayout.jsx`, `pages/company/CompanyLayout.jsx`, `pages/agent/AgentLayout.jsx`.
  - Sample-data pages: `pages/admin/*` except `AdminDashboard.jsx`.
  - Mock data: `data/adminMock.js`, `data/roleMock.js`.
  - Old company workspace pages: `pages/app/Dashboard.jsx`, `Tickets.jsx`, `TicketDetail.jsx`, `Customers.jsx`, `Team.jsx`.

## Styling

- `src/styles.css` holds the design tokens: `:root` is light mode and `[data-theme="dark"]` is dark mode. Never hard-code colors; any new token goes in both blocks.
- Breakpoints are 1100px, 900px (the sidebar becomes a slide-out menu) and 700px (tables become stacked cards, using `data-label` on each `<td>`).
- Shared UI is in `components/ui.jsx` (`PageHeader`, `Field`, `Modal`, `ConfirmDialog`, `EmptyState`, `StatusBadge`, `PriorityBadge`, `Pagination`, ...) and `components/DashboardUi.jsx` (`StatCard`, `Donut`, `Meter`, `StatusPill`, `downloadCsv`).
- Dashboard styles are in `styles/dashboards.css` and role feature-page styles in `roles.css` (classes prefixed `rx-`, loaded through `components/roleUi.jsx`, which also holds shared feature-page widgets such as `StatTile`, `Stars`, `useForm` and `FilePicker`). `dashboards.css` is imported from `DashboardUi.jsx`, so it loads before `styles.css`. Overrides need higher specificity, for example `.stat-grid.admin-stats`.
- New team styles go at the end of the file with a prefix (`.sa-`, `.ca-`, `.agent-`, `.cu-`).
