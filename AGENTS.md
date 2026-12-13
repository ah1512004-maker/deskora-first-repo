# AGENTS.md — Deskora

Instructions for AI coding agents (and new teammates) working on this repository.

Section authors: 1 and 5 by Anas, 2 and 3 by Hassan, 4, 6 and 7 by Ahmed (each written on their own branch and merged through `integration`).

## 1. Product

Deskora is a SaaS help desk. A company uses it to answer its customers' support tickets as a team.

- **Problem it solves:** support requests are hard to track. Deskora puts every customer question in one ticket list, so a team can assign, answer and follow up on each ticket.
- **Who buys it:** companies. They sign up, choose a paid plan and pay for it.
- **Who uses it:** 4 roles: Super Admin, Company Admin, Support Agent, Customer (details in section 2).

This repo is a **frontend prototype** (a course project). There is no backend or database yet: all data is saved in the browser (localStorage), and payments are demo only. The only server code is one small shared local AI proxy (`server/`) that starts with `npm run dev` and calls Google Gemini for the three AI features: **Sentiment Analysis** (Ahmed), **Smart Ticket Routing** (Anas) and the **Quality Supervisor** (Hassan). Every AI feature also works without it, using clearly labelled simulated rules (section 4).

## 2. Users & Channels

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
- **Owner vs admin**: both are company admins, but only the `owner` can change the plan, card or subscription on the Billing page (`api.js` `requireRole(user, ['owner'])`).
- **Per-company permissions** (Company Admin → Roles & permissions, `companyApi.js`):
  - Each company toggles `PERMISSIONS` keys for `admin` and `agent`, stored in `company.permissions`. They are saved and shown, but the route and data guards above do not read them yet.
  - The keys are `tickets.viewAll`, `tickets.reply`, `tickets.notes`, `tickets.status`, `tickets.assign`, `customers.manage`, `team.manage`, `reports.view`, `billing.manage`, `settings.manage` and `roles.manage`.
  - Agents default to view, reply, notes and status.
  - `LOCKED_PERMISSIONS` keeps `roles.manage` and `team.manage` always on for admins, so a company can't lock itself out.
- **Platform staff sub-roles** (`platformApi.js` `STAFF_ROLES`): `superadmin`, `support` and `billing`, shown on the Platform users page.
- **Plan gating** (`data/plans.js` `planAllows`): the knowledge base and reports are locked on lower plans. The plan also caps the number of agent seats.
- **Notifications** are per user. Types are listed in `NOTIFICATION_TYPES` (`roles.js`), and users can switch each type off in My profile. Inside `mutate`, use the ready-made `notifyEvents.*` helpers in `api.js`; from pages, use `emitNotification()`.

### Ticket channels

Every ticket has `channel`: `'email' | 'portal' | 'chat'`. The display labels in `lib/format.js` `CHANNEL_LABELS` are Email, Help center and Chat. It records where the request came from and is shown on ticket lists and ticket pages ("via Help center").

Implemented (working in the browser):
- `portal`: created by a logged-in customer in their dashboard (`customerApi.createRequest`), or by anyone through the **public help center form** at `/help/:slug` (`api.submitHelpRequest`). On the same page a visitor can look up a request by number and email and reply to it (`lookupHelpRequest`, `replyToHelpRequest`).
- The **customer ticket system**: customers follow their tickets, reply and rate them at `/app/customer/tickets`; staff answer at `/app/tickets/:id`.

Simulated only (a label, no real channel):
- `email`: set on tickets that staff create on the New ticket form (`api.createTicket`) and on the welcome ticket. No email is received or sent; password-reset and invitation "emails" are shown on screen instead.
- `chat`: appears only in seeded demo tickets (`roleData.js`). There is no live chat feature.
- **WhatsApp** is not implemented: there is no WhatsApp channel, code or integration.

Ticket statuses are `open`, `pending` (waiting on the customer), `resolved` and `closed`. Priorities are `low`, `medium`, `high` and `urgent`. Customers can reply until a ticket is `closed` and can rate a `resolved` or `closed` ticket once (1–5 stars). Ratings feed the CSAT numbers on the dashboards.

### AI smart ticket routing

Every new customer ticket (`customerApi.createRequest` and the public help center form `api.submitHelpRequest`) is assigned automatically by `routeTicketWithAI(ticketId, text)` in `api.js`, called right after the ticket is saved:
- **Topic**: one of `Billing`, `Technical`, `Account`, `General`, or none. During `npm run dev` with a Gemini key it comes from **Gemini** through the shared AI proxy (task `route-ticket`, see section 4). Otherwise (no key, error, rate limit, answer slower than 8 s, or `view/index.html`) it comes from the **keyword rules** (`TOPIC_KEYWORDS`, simulated AI).
- **Agent**: only active users with role `agent` of the ticket's company. The one with the most experience on that topic (`db.agentTopics`), ties go to fewer open tickets. No topic or no agent with that topic: the agent with the fewest open tickets.
- **Experience updates** (`creditTicketExperience` in `api.js`): `db.agentTopics` starts from seeded history (`seed.js`). When a ticket is first Resolved or Closed, +1 goes to the agent who sent the **last reply to the customer** (not simply the latest assignee), on the ticket's routing topic (or its category for older tickets). It is saved as `ticket.experienceCredit`, so more replies, Resolved → Closed, reopening, a pass back or a reassignment never count the same ticket twice.
- Saved on the ticket as `ticket.ai` (`source: 'gemini' | 'keywords'`, `topic`, `method`, `agentId`…). The "Assigned by AI" badge (`AiTopicBadge`) and the AI routing card on the ticket page show the topic, the reason and the source ("Gemini" or "keyword rules (simulated)"). The card keeps the original AI recommendation apart from the current agent and the assignment method (`assignmentMethod()` in `roleUi.jsx`: AI, Manual or Unassigned), plus who passed the ticket back and when. The badge says "Assigned by AI" only while the AI's choice still holds; after a pass back or a manual change it says "AI topic". Routing runs only when a ticket is created, so later replies never change an assignment. Staff only: customer APIs never return `ticket.ai`.
- **Pass back**: the assigned agent can pass a ticket back (`agentApi.passBackTicket`). It becomes unassigned with `ticket.returned`, an internal note is added, company admins are notified, and they reassign it on Ticket assignment (`PassedBackBadge`).

## 3. What Exists Now

Every dashboard lives under `/app/<group>/*` inside the shared `AppLayout`: sidebar from `navFor()`, plus notification bell and account menu. Each `pages/dashboards/<Name>Dashboard.jsx` is a small router whose index is the overview page and whose other routes are the feature pages. Ticket links redirect to the shared staff ticket page `/app/tickets/:id` (`pages/agent/AgentTicket.jsx`). The overviews read live numbers from `data/dashboardApi.js`, which calculates everything from the shared database, so they change as soon as anything changes in any role. Every role also has `/app/profile` and `/app/notifications`.

| Dashboard | Overview shows | Feature pages | Data |
|---|---|---|---|
| **Super Admin** (`pages/admin/AdminDashboard.jsx`) | Total companies, active subscriptions (trials, suspended), total users, monthly revenue (TRY), 6-month revenue chart, subscriptions by plan, platform statistics, newest companies | `pages/platform/`: Companies (add, suspend, details, approve plan-change requests), Subscription plans (create, edit, remove), Platform users (invite, change role, disable), Payments & revenue, Platform settings | `platformApi.js` |
| **Company Admin** (`pages/company/CompanyDashboard.jsx`) | Total tickets (new, unassigned), active agents and seats, customer satisfaction, average first response, tickets per day, open/pending/resolved ring chart, agent performance table, recent tickets, CSV export | `pages/company/`: All tickets, Ticket assignment (incl. tickets passed back by agents), Team management, Customers (and their tickets), Roles & permissions, Analytics & reports, Subscription & billing (request plan change), Company settings. Also the knowledge base and help-center settings at `/app/knowledge` and `/app/settings` | `companyApi.js` |
| **Support Agent** (`pages/agent/AgentDashboard.jsx`) | Assigned, pending, resolved (30 days) and urgent tickets, "My queue", personal performance (rank, CSAT, resolution rate, first reply within 4h), tickets solved in the last 7 days | `pages/agent/`: My assigned tickets, My performance. The ticket page has replies, internal notes, status, priority, the AI routing card and Pass back | `agentApi.js` |
| **Customer** (`pages/customer/CustomerDashboard.jsx`) | Help-center style: article search, quick actions, my tickets, open, pending and resolved counts (waiting for rating), recent replies, popular articles | `pages/customer/`: My tickets, Create ticket, one ticket (reply, rate) | `customerApi.js` |

**AI features** (all staff only, all through the one shared AI proxy, all with a labelled simulated fallback):

| Feature | Owner | Proxy task(s) | Data | Where staff see it |
|---|---|---|---|---|
| Sentiment Analysis | Ahmed | `sentiment` | `sentimentApi.js`, `db.sentiments` | Sentiment column, filter and negative highlight on All tickets / My assigned tickets; "Customer sentiment" card on the ticket page |
| Smart Ticket Routing | Anas | `route-ticket` | `api.js` `routeTicketWithAI`, `ticket.ai`, `db.agentTopics` | "Assigned by AI" badges, AI routing card, Pass back, Ticket assignment |
| Quality Supervisor | Hassan | `quality-reply`, `quality-review` | `qualityApi.js`, `geminiApi.js`, `ticket.aiReview` | Check reply and Quality review on the ticket page; My quality, Quality Supervisor, Quality overview |

**AI Quality Supervisor (Hassan).** Scores how agents answered each solved ticket, 0–100, on tone & politeness (25%), empathy (20%), clarity (20%), solved the problem (20%) and speed (15%). Levels: 85+ Excellent, 70–84 Good, 50–69 Needs work, under 50 Poor. Without Gemini: word rules in `data/qualityApi.js` plus first-reply time and the customer's rating. Reviews are calculated when read; only `ticket.qualityAlertedAt` and a Gemini review (`ticket.aiReview`) are saved. Tickets with no reply to the customer are not reviewed.
- Real AI: with a Gemini key, `npm run dev` sends **Check reply** drafts and newly solved tickets to Gemini through the shared AI proxy (tasks `quality-reply` and `quality-review`, called by `data/geminiApi.js`). Without a key, in `view/index.html`, or when a call fails, the simulated rules are used.
- Source labels: each result shows **Gemini AI** (blue) or **Simulated AI** (purple, dashed outline); a dashboard whose reviews come from both shows **Mixed results** with the counts (`resultSource()` in `qualityApi.js`, `SourceTag`/`EngineTag` in `QualityUi.jsx`). The CSV export has a Source column.
- Staff ticket page (`/app/tickets/:id`): a **Check reply** button scores a draft before sending and offers a friendlier version, and a **Quality review** card shows the score, red flags and tips once the ticket is Resolved or Closed. Agents only see reviews of their own tickets.
- Support Agent → **My quality** (`/app/agent/quality`): average, best and weakest criterion, weekly trend, coaching tips, latest reviews.
- Company Admin → **Quality Supervisor** (`/app/company-admin/quality`): team score, per-agent table, flagged tickets (under 70), common problems, CSV export. Needs a plan with reports (Growth or Business). Admins need the `quality.view` permission; the owner always has it.
- Super Admin → **Quality overview** (`/app/super-admin/quality`): average per company, last 30 days, falling quality (5+ points down) highlighted.
- Alerts: a `quality_flag` notification goes to the company admins and the agent when a solved ticket scores Poor or has a rude reply (once per ticket).
- Customers never see quality data: every function in `qualityApi.js` needs a staff or Super Admin session.
- Shared code is in `components/QualityUi.jsx` and `styles/quality.css` (classes `.qa-`).

## 4. Tech & Structure

**Frontend + one local AI proxy.** There is no real database and no real payment, email or authentication. All data lives in the browser's `localStorage`. The one exception to "no backend / no external API" (agreed by the team) is the **local AI proxy** in `server/`, which runs inside the Vite dev server and is the only code that talks to Google Gemini (see "AI proxy" below).

**Stack** (from `package.json`)
- React 19 + Vite 8 (`@vitejs/plugin-react`), plain JavaScript (`.jsx`/`.js`), ES modules.
- `react-router-dom` 7 with **`HashRouter`** (addresses look like `#/app/agent`).
- `lucide-react` for icons.
- `vite-plugin-singlefile`: `npm run build` produces one self-contained `dist/index.html`, copied to `view/index.html`.
- Plain CSS: `src/styles.css` (design tokens, light/dark themes, shared components), `src/roles.css` (feature pages), `src/styles/dashboards.css` (overview dashboards). No CSS framework, no TypeScript, no state library.

**Folder structure**
```
index.html            Vite entry (blank if double-clicked; not the review file)
vite.config.js        base './', single-file build to dist/, loads the shared AI proxy plugin (server/aiProxy.js)
.env.example          Template for the git-ignored .env.local (GEMINI_API_KEY, GEMINI_MODEL); never commit .env.local
view/index.html       Generated review build (never edit by hand)
view/dashboards.html  Shortcut page linking to the four dashboards
server/               The one shared local AI proxy for Gemini + its tasks (runs inside npm run dev; never part of the build)
src/main.jsx          Startup: path→hash redirect, initTheme(), ensureDb(), ensureRoleData(), startSentimentWatcher(), providers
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
| `src/data/sentimentApi.js` | AI Sentiment Analysis: automatic analysis of new customer messages, keyword fallback, staff-only results (`db.sentiments`) |
| `server/aiProxy.js` | The shared local AI proxy (Vite plugin): `GET /api/ai/status`, `POST /api/ai/<task>`; adds the Gemini key, localhost only, 12 requests/minute for all tasks together, one retry on temporary Gemini errors |
| `server/aiTasks.js` | The 4 AI tasks (input check, prompt, JSON schema, answer check): `sentiment`, `route-ticket`, `quality-reply`, `quality-review` |
| `src/data/aiClient.js` | The one browser-side client of the proxy: `callAi(task, body)`, `getAiStatus()`, `proxyPossible()` |
| `src/data/qualityApi.js`, `src/data/geminiApi.js` | AI Quality Supervisor: simulated rules, Gemini calls (via `aiClient.js`), dashboards and alerts |
| `server/README.md` | The shared proxy interface (requests, answers, errors) and how teammates add an AI task |
| `src/data/roles.js` | Role ids, role groups and dashboard paths, notification types |
| `src/data/plans.js` | Subscription plans (prices in Turkish lira), `formatMoney` |
| `src/lib/auth.jsx` | `AuthProvider`, `useAuth`, `useLogout`, guards `RequireAuth`, `RequireRole`, `RequireGroup`, `DashboardRedirect` |
| `src/lib/hooks.js` | `useQuery` (re-runs on any data change), `useAction`, `useDocumentTitle` |
| `src/lib/theme.jsx` | Light/dark/system theme, `ThemeToggle` (saved as `deskora_theme`) |

**Shared components and layouts**
- `components/AppLayout.jsx`: the one logged-in layout for all roles: role-based sidebar (`navFor`), top bar with role label, `ThemeToggle`, `NotificationBell` and account menu.
- `components/MarketingLayout.jsx`: public pages (login, landing, pricing, sign-up).
- `components/ui.jsx`: `PageHeader`, `Field`, `Modal`, `Alert`, `StatusBadge`, `PriorityBadge`, `Avatar`, `Loading`, `ErrorState`, `EmptyState`, `SearchInput`, `Pagination`, `Dropdown`, `ConfirmDialog`, etc.
- `components/roleUi.jsx` (forms, stars, file picker, status badges), `components/DashboardUi.jsx` (stat cards, donut, meter), `components/BarChart.jsx`, `components/TicketConversation.jsx`, `components/NotificationBell.jsx`, `components/Sentiment.jsx` (sentiment badge, filter, ticket card; styles in `styles/sentiment.css`), `components/QualityUi.jsx` (quality scores, Check reply, source tags; `styles/quality.css`). Routing badges `AiTopicBadge` and `PassedBackBadge` are in `roleUi.jsx`.
- `components/roleNav.js`: sidebar link lists for each role.
- Not routed (kept from team branches for reference): `AdminLayout.jsx`, `DashboardRoleLayout.jsx`, `RoleLayout.jsx`, `DashboardPlaceholder.jsx`, `pages/admin/*` except `AdminDashboard.jsx`, `pages/company/CompanyLayout.jsx`, `pages/agent/AgentLayout.jsx`, `pages/shared/ComingSoon.jsx`, `data/adminMock.js`, `data/roleMock.js`.

**Mock API and data models**
- Pages never touch `localStorage` directly: they call async functions in `src/data/*Api.js` / `api.js`, which check the session and role and throw `ApiError` with a readable message.
- One database object in `localStorage` key **`deskora_db_v2`** with collections: `companies`, `users` (roles `super_admin`, `owner`, `admin`, `agent`, `customer`; customer users link to a customer via `customerId`), `customers`, `tickets` (rating stored on the ticket as `ticket.rating`), `messages` (`internal: true` = internal note), `articles`, `invoices`, `notifications`, `plans`, `planRequests`, `platformStaff`, `platformSettings`, `passwordResets`, `contactMessages`, `sentiments` (ticket id → AI sentiment result; staff only, so it is never stored on the ticket that customer APIs return), `agentTopics` (agent id → solved tickets per routing topic), `meta`.
- Staff-only AI fields on a ticket: `ai` (routing), `returned` (passed back), `experienceCredit` (counted once for routing experience), `aiReview` and `qualityAlertedAt` (quality). Customer APIs return explicit fields only and never include them.
- Fake data lives in `src/data/seed.js` (base data) and `src/data/roleData.js` (`extendDemoData`). Reset it from the Company Admin "Help center" settings page (`/app/settings`).

**State**
- No global store. `useQuery` reads through the API and re-renders on every `writeDb` (and on changes in other tabs).
- Session: `localStorage` key `deskora_session` holds the logged-in user id. Theme: `deskora_theme`.

**Authentication simulation**
- `login(email, password)` compares a SHA-256 hash (`hashPassword` in `store.js`) with the user's saved hash. Demo only, not real security.
- Demo accounts are listed in `DEMO_ACCOUNTS` (`seed.js`) and as buttons on the Login page. `#/roles` logs in as a demo person without a password.
- Forgot/reset password and customer registration are simulated in `api.js` (no emails are sent). Users of a suspended company cannot log in.

**Shared AI proxy (Gemini)** (`server/`, interface in `server/README.md`)
- One proxy for every AI feature. `npm run dev` (and `npm run preview`) serve it at `/api/ai` on the same address as the app, so one command starts everything. It answers only requests from this computer and allows 12 Gemini requests per minute for all features together.
- Pages never call it directly: `src/data/*Api.js` files use `callAi(task, body)` from `src/data/aiClient.js`. Each task checks its input, puts user text between tags (never followed as instructions), asks Gemini for a fixed JSON schema and checks the answer before it reaches the browser.
- API key (first found wins, read on every request): the `GEMINI_API_KEY` environment variable, then `GEMINI_API_KEY=...` in the git-ignored `.env.local` in the repo root (template: `.env.example`), then `<home folder>/.deskora-secrets/gemini.env` (or `GEMINI_KEY_FILE`). Each developer uses their own free key. The key never reaches the browser.
- Model: `gemini-3.5-flash-lite` (stable, Gemini free tier; change with `GEMINI_MODEL` in the same places). Free-tier content may be used by Google to improve its products, so only synthetic demo text is sent.
- Fallbacks: without the proxy or key, on errors, timeouts or the rate limit, each feature uses its simulated rules and says so: sentiment "Keyword estimate" (≈, dashed outline), routing "keyword rules (simulated)", quality "Simulated AI". `view/index.html` (opened from a file) never calls the proxy.
- To add an AI feature: add a task to `server/aiTasks.js` (`input`, `system`, `schema`, `clean`), then call it with `callAi()` from your own `src/data/<feature>Api.js` with a labelled fallback.

**AI Sentiment Analysis** (Ahmed, `sentimentApi.js`)
- Every ticket gets the sentiment of its latest customer message: Positive, Neutral or Negative with an estimated confidence, emotion and a one-sentence explanation.
- New customer messages (customer dashboard, public help center, staff-created tickets, customer replies) are analyzed automatically by Gemini: `startSentimentWatcher()` reacts to data changes in every open tab; a `pending` mark prevents double analysis.
- Tickets that existed before the feature first ran (`meta.sentimentSince`) get a free keyword estimate, so demo data does not use AI quota. "Check with AI" on the ticket page re-checks one ticket with Gemini.
- Staff see a Sentiment column, a sentiment filter and highlighted negative rows on All tickets (company admin) and My assigned tickets (agent), and a "Customer sentiment" card on the ticket page. Customers never see sentiment.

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

- Shared pages (all roles): `/app/profile`, `/app/notifications`. Who may open which page: see "Route guards" in section 2.
- Old team addresses (`/admin`, `/company`, `/agent`, `/customer`, `/platform`, `/portal`) redirect to the `/app/...` pages.

## 5. How to Run & Test

**See the app without installing anything:** open `view/index.html` in a browser (double-click it). It holds the latest build of the current branch. The `index.html` in the root is only Vite's start file and shows a blank page.

**Run it for coding:**

1. Install Node.js 20.19+ (20.x) or 22.12 or newer (required by Vite 8 in `package-lock.json`: `^20.19.0 || >=22.12.0`).
2. In the repo root, run `npm install` (once, and again when `package.json` changes).
3. Optional, for real AI: copy `.env.example` to `.env.local` (git-ignored) and put your own Gemini key after `GEMINI_API_KEY=`, or put the same line in `<home folder>/.deskora-secrets/gemini.env` outside the repo. Never commit or paste the key. Without it the app still works with the simulated AI.
4. Run `npm run dev` and open http://localhost:5173. It also starts the shared AI proxy (the terminal shows "AI proxy: /api/ai using gemini-3.5-flash-lite for sentiment, route-ticket, quality-reply, quality-review (API key found)"). http://localhost:5173/api/ai/status shows `ready: true` when the key is found (it never shows the key). The page reloads on every save. Addresses use a `#`, for example `http://localhost:5173/#/roles`.

**Checking the AI features:** create a ticket as the Customer, then log in as Company Admin. The routing badge ends with "· Gemini" or "· keyword rules (simulated)", the sentiment badge has no "≈" when Gemini made it, and quality results say "Gemini AI" or "Simulated AI".

**Before every commit:** run `npm run build`. It rebuilds `view/index.html` from `src`, so teammates can review the work with a double-click. Never edit `view/index.html` by hand.

Log in with the 4 demo account buttons on the Login page, or open #/roles to pick a role without a password.

**How to test:** there are no automatic tests yet. Test by hand:

1. Log in as each of the 4 roles and check that the role's dashboard opens and the pages you changed work.
2. Keep the browser console open (`F12` → **Console**). Any red error names the file and line.
3. All roles share one demo database, so a ticket created by the Customer should also appear for the Company Admin and the Agent.
4. If the data looks old or broken, log in as Company Admin and open **Help center** in the side menu (`/app/settings`) and click **Reset all data**. Or clear it in the browser: `F12` → Application → Local Storage.
5. For AI changes, test both ways: with the key (results labelled Gemini) and without it or in `view/index.html` (simulated results, clearly labelled). Use only synthetic messages, keep real Gemini calls few (free-tier limits), and check that customers see no AI data.
6. Check the layout at 390, 768, 858, 1024, 1440 and 1920 px wide, in light and dark mode. Between 701 and 1199 px the ticket lists (All tickets, My assigned tickets) show each ticket as a 3-column card (`styles/sentiment.css`), so sentiment and routing badges stay visible without scrolling sideways.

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
- AI features share one proxy: add your feature as a task in `server/aiTasks.js` and call it through `src/data/aiClient.js`. Do not add another proxy, `server.proxy` entry or `define` flag in `vite.config.js`.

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
- Keep Deskora a browser app (React + Vite). The only server code allowed is the local AI proxy in `server/`, which runs inside `npm run dev` (agreed by the team for the AI features).
- Never add another backend, server, real database, real authentication, real email or real payments. The only external API is Google Gemini (free tier), called only from `server/aiProxy.js`.
- Never put an API key in a tracked file, in `src/`, in a `VITE_` variable, in `view/index.html` or in chat. It lives only in the git-ignored `.env.local`, outside the repo (`~/.deskora-secrets/gemini.env`) or in the `GEMINI_API_KEY` environment variable.
- Send only synthetic demo text to Gemini, never real customer data.
- A new AI feature adds a task in `server/aiTasks.js` and its own `src/data/<feature>Api.js` that calls `aiClient.js`, and must still work (with a fallback) when the proxy is not running.
- Every AI result shown on screen must say where it came from (Gemini or simulated), and AI data is staff only: never return it from customer APIs.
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
