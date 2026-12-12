# AGENTS.md — Deskora

Instructions for AI coding agents (and new teammates) working on this repository.

## 1. Product

## 2. Users & Channels

## 3. What Exists Now

## 4. Tech & Structure

**Frontend only.** There is no backend, no real database, no external API and no real payment or email. All data lives in the browser's `localStorage`.

**Stack** (from `package.json`)
- React 19 + Vite 8 (`@vitejs/plugin-react`), plain JavaScript (`.jsx`/`.js`), ES modules.
- `react-router-dom` 7 with **`HashRouter`** (addresses look like `#/app/agent`).
- `lucide-react` for icons.
- `vite-plugin-singlefile`: `npm run build` produces one self-contained `dist/index.html`, copied to `view/index.html`.
- Plain CSS: `src/styles.css` (design tokens, light/dark themes, shared components), `src/roles.css` (feature pages), `src/styles/dashboards.css` (overview dashboards). No CSS framework, no TypeScript, no state library.

**Folder structure**
```
index.html            Vite entry (blank if double-clicked; not the review file)
vite.config.js        base './', single-file build to dist/
view/index.html       Generated review build (never edit by hand)
view/dashboards.html  Shortcut page linking to the four dashboards
src/main.jsx          Startup: path→hash redirect, initTheme(), ensureDb(), ensureRoleData(), providers
src/App.jsx           All routes and route guards
src/components/       Layouts and shared UI
src/data/             Mock API, fake data, localStorage store
src/lib/              Auth, hooks, theme, toast, formatting
src/pages/            Pages, grouped by area (marketing, dashboards, admin, company, agent, customer, platform, shared, app, portal)
```

**Important files**
| File | Responsibility |
|---|---|
| `src/data/store.js` | localStorage "database": `readDb`, `writeDb`, `mutate`, `uid`, `ensureDb`, `resetDb`, session id, `onDbChange`, `hashPassword` |
| `src/data/seed.js` | Fake data: `buildSeed()` (Acme Cloud company, users, customers, tickets, messages, articles, invoices), `upgradeSeed()`, `DEMO_ACCOUNTS` |
| `src/data/roleData.js` | Extra fake data for the role areas (more companies, plans, platform staff, ticket history) via `ensureRoleData()`; session helpers `platformSession`, `memberSession`, `customerSession` |
| `src/data/api.js` | Core mock API: auth, tickets, customers, team, knowledge base, billing, help center, profile, notifications (`notifyEvents`) |
| `src/data/platformApi.js`, `companyApi.js`, `agentApi.js`, `customerApi.js` | Role feature APIs (Super Admin, Company Admin, Agent, Customer) |
| `src/data/dashboardApi.js` | Live numbers for the four overview dashboards |
| `src/data/roles.js` | Role ids, role groups and dashboard paths, notification types |
| `src/data/plans.js` | Subscription plans (prices in Turkish lira), `formatMoney` |
| `src/lib/auth.jsx` | `AuthProvider`, `useAuth`, `useLogout`, guards `RequireAuth`, `RequireRole`, `RequireGroup`, `DashboardRedirect` |
| `src/lib/hooks.js` | `useQuery` (re-runs on any data change), `useAction`, `useDocumentTitle` |
| `src/lib/theme.jsx` | Light/dark/system theme, `ThemeToggle` (saved as `deskora_theme`) |

**Shared components and layouts**
- `components/AppLayout.jsx`: the one logged-in layout for all roles: role-based sidebar (`navFor`), top bar with role label, `ThemeToggle`, `NotificationBell` and account menu.
- `components/MarketingLayout.jsx`: public pages (login, landing, pricing, sign-up).
- `components/ui.jsx`: `PageHeader`, `Field`, `Modal`, `Alert`, `StatusBadge`, `PriorityBadge`, `Avatar`, `Loading`, `ErrorState`, `EmptyState`, `SearchInput`, `Pagination`, `Dropdown`, `ConfirmDialog`, etc.
- `components/roleUi.jsx` (forms, stars, file picker, status badges), `components/DashboardUi.jsx` (stat cards, donut, meter), `components/BarChart.jsx`, `components/TicketConversation.jsx`, `components/NotificationBell.jsx`.
- `components/roleNav.js`: sidebar link lists for each role.
- Not routed (kept from team branches for reference): `AdminLayout.jsx`, `DashboardRoleLayout.jsx`, `RoleLayout.jsx`, `DashboardPlaceholder.jsx`, `pages/admin/*` except `AdminDashboard.jsx`, `pages/company/CompanyLayout.jsx`, `pages/agent/AgentLayout.jsx`, `pages/shared/ComingSoon.jsx`, `data/adminMock.js`, `data/roleMock.js`.

**Mock API and data models**
- Pages never touch `localStorage` directly: they call async functions in `src/data/*Api.js` / `api.js`, which check the session and role and throw `ApiError` with a readable message.
- One database object in `localStorage` key **`deskora_db_v2`** with collections: `companies`, `users` (roles `super_admin`, `owner`, `admin`, `agent`, `customer`; customer users link to a customer via `customerId`), `customers`, `tickets` (rating stored on the ticket as `ticket.rating`), `messages` (`internal: true` = internal note), `articles`, `invoices`, `notifications`, `plans`, `planRequests`, `platformStaff`, `platformSettings`, `passwordResets`, `contactMessages`, `meta`.
- Fake data lives in `src/data/seed.js` (base data) and `src/data/roleData.js` (`extendDemoData`). Reset it from the Company Admin "Help center" settings page (`/app/settings`).

**State**
- No global store. `useQuery` reads through the API and re-renders on every `writeDb` (and on changes in other tabs).
- Session: `localStorage` key `deskora_session` holds the logged-in user id. Theme: `deskora_theme`.

**Authentication simulation**
- `login(email, password)` compares a SHA-256 hash (`hashPassword` in `store.js`) with the user's saved hash. Demo only, not real security.
- Demo accounts are listed in `DEMO_ACCOUNTS` (`seed.js`) and as buttons on the Login page. `#/roles` logs in as a demo person without a password.
- Forgot/reset password and customer registration are simulated in `api.js` (no emails are sent). Users of a suspended company cannot log in.

**Routing** (`src/App.jsx`)
- `/` = Login (entry page), `/home` = landing page, plus `/pricing`, `/signup`, `/register`, `/forgot-password`, `/reset-password`, `/help/:slug`, `/roles`.
- `/app/*` is wrapped in `RequireAuth` + `AppLayout`; `/app` sends each user to their own dashboard (`dashboardPath` in `roles.js`). Logging out returns to `/login`.
- Four role areas, each guarded by `RequireGroup` and defined in `src/pages/dashboards/`:

| Role | Area | Route file | Overview page | Feature pages |
|---|---|---|---|---|
| Super Admin (`super_admin`) | `/app/super-admin/*` | `SuperAdminDashboard.jsx` | `pages/admin/AdminDashboard.jsx` | `pages/platform/*` |
| Company Admin (`owner`, `admin`) | `/app/company-admin/*` | `CompanyAdminDashboard.jsx` | `pages/company/CompanyDashboard.jsx` | `pages/company/*` |
| Support Agent (`agent`) | `/app/agent/*` | `AgentDashboard.jsx` | `pages/agent/AgentDashboard.jsx` | `pages/agent/*` |
| Customer (`customer`) | `/app/customer/*` | `CustomerDashboard.jsx` | `pages/customer/CustomerDashboard.jsx` | `pages/customer/*` |

- Shared pages: `/app/profile`, `/app/notifications` (all roles); `/app/tickets/:id` (staff ticket page), `/app/tickets/new`, `/app/knowledge` (company admins and agents); `/app/settings`, `/app/billing` (company admins).
- Old team addresses (`/admin`, `/company`, `/agent`, `/customer`, `/platform`, `/portal`) redirect to the `/app/...` pages.

## 5. How to Run & Test

## 6. Team Workflow

**Team:** Ahmed, Hassan and Anas.

**Branches:** `ahmed`, `hassan`, `Anas` (one per member), `integration` (combines all members' work), `main` (approved, released version).

**Current practice (what the team does now)**
- Tasks are assigned to each member through Trello.
- Each member works only on their own branch; nobody commits directly to `main` (README "How we work as a team").
- Before starting, review the task requirements and plan the change; bring the latest `main` into your branch (`git merge main`).
- Run `npm run build` before every commit so `view/index.html` shows the latest work; reviewers open that file on the member's branch.
- Commits are small and about one thing; recent commits use prefixes such as `feat:` and `docs:` (for example `feat: complete shared frontend foundation and authentication`).
- Push only to your own branch (`git push origin your-branch`).
- Member branches are merged into `integration` one at a time (ahmed → hassan → Anas), conflicts are resolved there, the app is built and tested in the browser, and only after team approval is `integration` merged into `main`.
- Conflicts in `view/index.html` are never fixed by hand: run `npm run build` again and commit the result.

**Documented but not yet used consistently**
- README and INTEGRATION_GUIDE ask members to open a Pull Request from their branch into `main` for team review. So far, merges have gone through the `integration` branch instead of GitHub Pull Requests.

**Avoiding merge conflicts in shared files**
- Change only the files of your own area; shared files (`src/App.jsx`, `src/components/AppLayout.jsx`, `src/components/roleNav.js`, `src/data/api.js`, `src/data/seed.js`, `src/styles.css`) need agreement with the team first.
- Add new data through new API functions or new files instead of rewriting shared ones.
- Pull `main` into your branch often.

## 7. Rules for the Agent

- Inspect the existing project (README.md, INTEGRATION_GUIDE.md, this file, the relevant source) before editing anything.
- Read the task requirements and write a short plan before implementing.
- Work only on the branch you are assigned; check `git branch --show-current` first.
- Never commit to, push to or work directly on `main`.
- Keep Deskora strictly frontend-only: React + Vite in the browser.
- Never add a backend, server, real database, external API, real authentication, real email or real payments.
- Read and write data only through `src/data/*Api.js` / `api.js`; never access `localStorage` from pages.
- Add fake data in `src/data/seed.js` or `src/data/roleData.js`; never create a second mock database.
- Reuse the shared layouts and components (`AppLayout`, `ui.jsx`, `roleUi.jsx`, `DashboardUi.jsx`) and the `notifyEvents` notifications.
- Put new role pages in that role's folder and route file in `src/pages/dashboards/`.
- Preserve every teammate's work; never delete, rewrite or overwrite another member's files or features.
- Do not add dependencies, refactor or redesign unless the task asks for it.
- Never edit `view/index.html` by hand; regenerate it with `npm run build`.
- Run `npm run build` and test the change in the browser for the affected roles before committing.
- Commit only files related to the task, with a short `feat:`/`fix:`/`docs:` message.
- Never commit passwords, API keys, secrets, `.env` files or personal data.
- Never force push, and never delete branches.
- Never merge into `main` without explicit approval from the team.
- Ask the team when a requirement is unclear instead of guessing.
