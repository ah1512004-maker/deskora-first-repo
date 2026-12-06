# Deskora Integration Guide

How to connect your dashboard to the shared Deskora frontend without breaking anyone else's work.

> ⚠️ **Frontend prototype only.** Login, roles, permissions and payments are *simulated* in the browser. Everything is stored in `localStorage`. None of it is real security. A real backend would have to check every permission again.

---

## 1. Who owns what

| Area | Owner | Your files |
|---|---|---|
| Public website, login/sign-up, shared components, data layer, notifications, profile, routing | Ahmed (shared foundation) | everything not listed below |
| Super Admin Dashboard | Super Admin teammate | `src/pages/dashboards/SuperAdminDashboard.jsx` + your own folder |
| Company Admin Dashboard | Company Admin teammate | `src/pages/dashboards/CompanyAdminDashboard.jsx` + your own folder |
| Support Agent Dashboard | Agent teammate | `src/pages/dashboards/AgentDashboard.jsx` + your own folder |
| Customer Dashboard | Customer teammate | `src/pages/dashboards/CustomerDashboard.jsx` + your own folder |

Each dashboard file is a **temporary placeholder** right now. Replace the whole file with your real dashboard.

---

## 2. Run and test

```bash
npm install        # once, and after package.json changes
npm run dev        # http://localhost:5173 (updates as you save)
npm run build      # checks the build AND regenerates view/index.html
```

`view/index.html` is the whole app in one file. Double-click it to review without installing anything. Run `npm run build` before every commit so it shows your latest work.

---

## 3. Demo accounts

All passwords: **`demo1234`**. The login page has one-click buttons for each.

| Role group | Email | Lands on |
|---|---|---|
| Super Admin | `super@deskora.app` | `/app/super-admin` |
| Company Admin | `demo@deskora.app` (owner of Acme Cloud) | `/app/company-admin` |
| Support Agent | `lena@acmecloud.example` | `/app/agent` |
| Customer | `jordan@northwind.example` (customer of Acme Cloud) | `/app/customer` |

More company staff: `omar@acmecloud.example` (admin). Data is wrong or stale? In the app go to **Settings → Reset all data**, or clear Local Storage in the browser (F12 → Application).

---

## 4. Folder structure

```
src/
  App.jsx                    All routes (addresses) and their role guards
  main.jsx                   Starts the app (router, login state, toasts, theme)
  styles.css                 The whole design system (tokens, light/dark, components)
  data/                      THE shared data layer (one mock database for everyone)
    api.js                   Every data function. Pages only talk to this file.
    store.js                 localStorage read/write + change events
    seed.js                  Demo data + DEMO_ACCOUNTS + safe upgrades of old data
    roles.js                 Role ids, role groups, dashboard paths, notification types
    plans.js                 Subscription plans and prices
  lib/
    auth.jsx                 useAuth, useRoleGroup, RequireAuth, RequireRole, RequireGroup
    hooks.js                 useQuery (live data), useAction (buttons/forms), useDocumentTitle
    theme.jsx                Light/dark/system theme, ThemeToggle, useTheme
    toast.jsx                useToast() pop-up messages
    format.js                Dates, durations, labels
  components/                Shared UI (see section 7)
  pages/
    marketing/               Public website + login, sign-up, forgot/reset password
    dashboards/              ⭐ The four role dashboards (one file per teammate)
    shared/                  Profile and Notifications (all roles)
    app/                     Company workspace: tickets, customers, team, KB, settings, billing
    portal/                  Public customer help center (/help/:slug)
```

---

## 5. Roles and routes

Role identifiers are stored on `user.role`. They're defined in `src/data/roles.js`. **Always import them, don't type the strings.**

| Role group (logical role) | `user.role` values | Dashboard route |
|---|---|---|
| `super-admin` | `super_admin` | `/app/super-admin` |
| `company-admin` | `owner`, `admin` | `/app/company-admin` |
| `agent` | `agent` | `/app/agent` |
| `customer` | `customer` | `/app/customer` |

`owner` is the company admin who created the workspace and is the only one who can change billing. `owner`, `admin` and `agent` existed before and still work.

```js
import { ROLES, roleGroup, dashboardPath, isStaff } from '../../data/roles.js';

roleGroup('owner');          // 'company-admin'
dashboardPath('agent');      // '/app/agent'
user.role === ROLES.CUSTOMER // true / false
```

**Routes after login** (all inside the app layout with sidebar, top bar, bell and account menu):

| Route | Who | File |
|---|---|---|
| `/app` | everyone | redirects to the user's own dashboard |
| `/app/super-admin/*` | super admin | `pages/dashboards/SuperAdminDashboard.jsx` |
| `/app/company-admin/*` | owner, admin | `pages/dashboards/CompanyAdminDashboard.jsx` |
| `/app/agent/*` | agent | `pages/dashboards/AgentDashboard.jsx` |
| `/app/customer/*` | customer | `pages/dashboards/CustomerDashboard.jsx` |
| `/app/profile` | everyone | `pages/shared/Profile.jsx` |
| `/app/notifications` | everyone | `pages/shared/Notifications.jsx` |
| `/app/tickets`, `/app/tickets/:id`, `/app/tickets/new`, `/app/customers`, `/app/team`, `/app/knowledge…`, `/app/settings` | owner, admin, agent | `pages/app/…` |
| `/app/billing` | owner, admin | `pages/app/Billing.jsx` |

**Public routes:** `/`, `/pricing`, `/login`, `/signup` (company registration), `/register` (customer account), `/forgot-password`, `/reset-password?token=…`, `/help/:slug`, `/help/:slug/articles/:id`.

In the browser, addresses have a `#`: `http://localhost:5173/#/app/agent`. A user who opens a page their role can't use is sent to their own dashboard.

---

## 6. How to connect your dashboard (step by step)

The `/*` on your route means **you own every address under it**. Add sub-pages there without touching `App.jsx`.

**1. Replace your placeholder file** (example: Agent):

```jsx
// src/pages/dashboards/AgentDashboard.jsx
import { Routes, Route, Link } from 'react-router-dom';
import { listTickets } from '../../data/api.js';
import { useQuery, useDocumentTitle } from '../../lib/hooks.js';
import { PageHeader, Loading, ErrorState, EmptyState } from '../../components/ui.jsx';
import MyQueue from './agent/MyQueue.jsx';           // your own sub-pages live in your own folder

function Home() {
  useDocumentTitle('Agent');
  const { data, loading, error } = useQuery(() => listTickets({ assignee: 'me', status: 'active' }));
  if (loading) return <Loading />;
  if (error) return <ErrorState error={error} />;
  return (
    <>
      <PageHeader title="My work" actions={<Link to="queue" className="btn btn-primary">Open queue</Link>} />
      {data.length === 0 ? <EmptyState title="Nothing assigned" /> : <div className="card">{data.length} open tickets</div>}
    </>
  );
}

export default function AgentDashboard() {
  return (
    <Routes>
      <Route index element={<Home />} />            {/* /app/agent */}
      <Route path="queue" element={<MyQueue />} />  {/* /app/agent/queue */}
    </Routes>
  );
}
```

**2. Put extra files in your own folder:** `src/pages/dashboards/agent/`, `…/super-admin/`, `…/company-admin/` or `…/customer/`.

**3. Add your menu links** to your own group in `navFor()` in `src/components/AppLayout.jsx`. Change only your group's line:

```js
agent: [{ to: '/app/agent', label: 'Dashboard', icon: LayoutDashboard, end: true },
        { to: '/app/agent/queue', label: 'My queue', icon: Inbox },   // ← new
        ...workspace, ...common],
```

**4. Need new data?** Add a function to `src/data/api.js` (see section 8), at the bottom of the matching section. Don't edit the seed data or `store.js` without telling the team.

**5. Test as your role:** log in with your demo account, run `npm run build`, commit, push to your branch, and open a Pull Request into `main`.

---

## 7. Shared components and design system

Import from `src/components/ui.jsx` unless noted. Look at existing pages for real examples.

| Component | Use |
|---|---|
| `PageHeader title subtitle actions` | Top of every page |
| `Loading` / `Skeleton` | Loading placeholders (pulsing grey lines) |
| `ErrorState error onRetry` | When `useQuery` returns an error |
| `EmptyState icon title action` | Empty lists |
| `StatusBadge status` / `PriorityBadge priority` | Ticket status (open, pending, resolved, closed) and priority (low…urgent) |
| `Avatar name color size` | Round initials |
| `Field label hint` | Form label + input: `<Field label="Name">{(id) => <input id={id} />}</Field>` |
| `PasswordInput` | Password with show/hide button |
| `SearchInput value onChange` | Search box with icon |
| `Modal title onClose footer` | Pop-up window |
| `ConfirmDialog message onConfirm onCancel danger` | "Are you sure?" |
| `Dropdown trigger label` | Menu; items use `className="menu-item"` |
| `usePagination(list, 10)` + `Pagination` | `const p = usePagination(rows); … p.items … <Pagination {...p} />` |
| `Alert kind` | Inline message: `error`, `success`, `info` |
| `useToast()` (`lib/toast.jsx`) | `toast('Saved')`, `toast('Failed', 'error')` |
| `BarChart` (`components/BarChart.jsx`) | Single-series bar chart with tooltip and table view |
| `PlanCards`, `CycleToggle` | Pricing cards |
| `NotificationBell` | Already in the top bar, no need to add it |

**CSS classes:** `card`, `card flush` (tables), `card-head`, `card-title`, `btn btn-primary | btn-outline | btn-text | btn-danger | btn-danger-text`, `btn-sm`, `btn-block`, `table`, `form`, `form-grid-2`, `form-row-end`, `filters`, `tabs`, `segmented`, `stat-grid` + `stat`, `badge`, `muted`, `small`, `sub`.

**Design tokens** are at the top of `src/styles.css`, in `:root` for light mode and `[data-theme="dark"]` for dark mode. Use `var(--accent)`, `var(--surface)`, `var(--bg)`, `var(--ink)`, `var(--ink-soft)`, `var(--line)`, `var(--good)`, `var(--warn)`, `var(--critical)`. **Never hard-code colors**, or dark mode will break. Icons come from `lucide-react` ([lucide.dev/icons](https://lucide.dev/icons)). Layout breakpoints are 1100px, 900px (sidebar becomes a slide-out menu) and 700px (tables become stacked cards).

---

## 8. Mock API (`src/data/api.js`)

Every function is `async` and throws an `ApiError` with a readable message. Each one checks the logged-in user's role and only returns that user's company's data (simulated company isolation).

```js
const { data, loading, error } = useQuery(() => listTickets({ status: 'open' }), [/* deps */]);   // read (auto-refreshes on any change)
const save = useAction(async () => { await updateTicket(id, { status: 'resolved' }); toast('Saved'); });  // write
// save.run(), save.busy, save.error
```

| Area | Functions | Allowed roles |
|---|---|---|
| Auth | `getMe`, `login`, `logout`, `signup` (company registration), `registerCustomer`, `listPublicCompanies`, `requestPasswordReset`, `resetPassword` | public |
| Profile | `updateProfile({ name, email, color })`, `changePassword`, `updatePreferences(patch)` | everyone |
| Notifications | `listNotifications({ unreadOnly })`, `markNotificationRead(id, read)`, `markAllNotificationsRead`, `deleteNotification`, `clearNotifications`, `emitNotification(options)` | everyone (own only) |
| Dashboard | `getDashboard` | staff |
| Tickets | `listTickets({ status, priority, assignee: 'all'\|'me'\|'none'\|userId, q })`, `getTicket`, `createTicket`, `updateTicket`, `replyToTicket`, `deleteTicket` (admins) | staff |
| Customers | `listCustomers(q)`, `getCustomer`, `saveCustomer` | staff |
| Team | `listTeam`, `inviteMember`, `updateMemberRole`, `removeMember` | staff (changes: admins) |
| Ratings | `listRatings` | staff |
| Knowledge base | `listArticles`, `getArticle`, `saveArticle`, `deleteArticle` | staff |
| Company / billing | `updateCompany`, `getBilling`, `changePlan`, `updateCard`, `payNow`, `cancelSubscription`, `resumeSubscription` | admins (billing changes: owner) |
| Customer | `listMyTickets()` (with messages and rating, no internal notes), `rateTicket(ticketId, 1–5, comment)` | customer |
| Platform | `listPlatformCompanies()` | super admin |
| Public help center | `getHelpCenter`, `getHelpArticle`, `submitHelpRequest`, `lookupHelpRequest`, `replyToHelpRequest`, `submitContactMessage` | public |

**Adding a function:** follow the pattern in the file:

```js
export async function listUrgentTickets() {
  const { db, company } = session();                          // staff only; session(readDb(), [ROLES.SUPER_ADMIN]) for others
  return db.tickets.filter((t) => t.companyId === company.id && t.priority === 'urgent');
}
export async function closeTicket(id) {
  const { company } = session();
  mutate((db) => {                                            // mutate = read, change, save, refresh every page
    const t = db.tickets.find((x) => x.id === id && x.companyId === company.id);
    if (!t) fail('This ticket does not exist.');
    t.status = 'closed';
    notifyEvents.statusChanged(db, t);                        // optional notification
  });
}
```

---

## 9. Shared data models

One mock database for everyone, saved under the localStorage key `deskora_db_v2`. **Don't create a separate database for your dashboard.**

| Collection | Main fields |
|---|---|
| `companies` (also the subscription) | `id, name, slug, supportEmail, brandColor, plan ('starter'\|'growth'\|'business'), cycle ('monthly'\|'annual'), status ('trialing'\|'active'\|'canceled'), trialEndsAt, currentPeriodEnd, card {brand,last4,exp,name}, nextTicketNumber, createdAt` |
| `users` (staff, customers, super admins) | `id, companyId (null for super admin), customerId (customers only), name, email, password (hash), role, status ('active'\|'removed'), color, prefs {notifications, emailDigest, language, timezone}, createdAt` |
| `customers` (a company's customers, with or without a login) | `id, companyId, name, email, org, createdAt` |
| `tickets` | `id, companyId, number, subject, status ('open'\|'pending'\|'resolved'\|'closed'), priority ('low'\|'medium'\|'high'\|'urgent'), customerId, assigneeId, channel ('email'\|'portal'\|'chat'), tags[], createdAt, updatedAt` |
| `messages` | `id, ticketId, authorType ('customer'\|'agent'), authorId, body, internal (note), createdAt` |
| `ratings` | `id, companyId, ticketId, customerId, agentId, score (1–5), comment, createdAt` |
| `notifications` | `id, userId, companyId, type, title, body, link, read, createdAt` |
| `articles` | `id, companyId, title, category, body, status ('draft'\|'published'), views, authorId, updatedAt` |
| `invoices` | `id, companyId, number, plan, cycle, seats, amount, status, date` |
| `passwordResets`, `contactMessages`, `meta` | internal |

**Changing the shape of data:** add new fields with a default in `upgradeSeed()` in `seed.js`, like `db.ratings ??= []`. That way everyone's saved data keeps working. Never rename or delete existing fields.

---

## 10. Notifications

Notifications are stored per user, so each role only sees its own. The bell in the top bar and the `/app/notifications` page work for every role. Users can switch off any type in **My profile → Preferences**.

**Types** (`NOTIFICATION_TYPES` in `roles.js`): `new_ticket`, `ticket_assigned`, `ticket_reply`, `ticket_status`, `ticket_rating`, `subscription`, `platform`.

**Already sent automatically:**

| Event | Who is notified |
|---|---|
| New ticket (staff form or help center) | company owner, admins and agents (not the person who created it) |
| Ticket assigned | the new assignee |
| Agent replies to the customer | the customer (if they have an account) |
| Ticket resolved / closed / status changed | the customer |
| Customer replies in the help center | the assignee (or the admins if nobody is assigned) |
| Customer rates a ticket | the assignee + company admins |
| Plan changed / payment / cancel | company owner and admins (+ super admins for plan changes and cancellations) |
| New company signs up, contact form | super admins |

**Send your own:**

```js
// from a page:
import { emitNotification } from '../../data/api.js';
await emitNotification({
  type: 'ticket_status',                 // one of NOTIFICATION_TYPES
  title: 'Ticket #1003 escalated',
  body: 'Moved to the billing team',
  link: '/app/tickets/t_3',
  userIds: ['u_lena'],                   // specific users, and/or:
  companyId: 'co_acme', roles: ['owner', 'admin'],   // every user with these roles in that company
});

// inside api.js, within mutate((db) => …): use the ready-made events
notifyEvents.newTicket(db, ticket);   notifyEvents.ticketAssigned(db, ticket);
notifyEvents.agentReplied(db, t);     notifyEvents.customerReplied(db, t);
notifyEvents.statusChanged(db, t);    notifyEvents.ticketRated(db, t, score);
notifyEvents.subscriptionChanged(db, company, title, body);   notifyEvents.platform(db, title, body);
```

---

## 11. Avoiding merge conflicts

1. **Work only on your own branch.** Never push to `main`; open a Pull Request.
2. **Stay inside your files:** your dashboard file plus your own folder in `src/pages/dashboards/`.
3. **Shared files need a heads-up in the group first:** `App.jsx`, `AppLayout.jsx`, `styles.css`, `api.js`, `seed.js`, `roles.js`, `ui.jsx`.
   - `api.js`: add new functions at the end of the right section, and don't change existing ones.
   - `styles.css`: add your styles at the end, in a block with a comment like `/* Agent dashboard */`, and prefix your class names (`.agent-…`, `.sa-…`, `.ca-…`, `.cu-…`).
   - `AppLayout.jsx`: only edit your own group's line in `navFor()`.
4. **Pull `main` into your branch often:** `git checkout main && git pull && git checkout your-branch && git merge main`.
5. **Conflict in `view/index.html`?** Don't fix it by hand. Run `npm run build`, then `git add .` and `git commit`.
6. **Don't add new npm packages** without asking the team.

---

## 12. Checklist before you push

- [ ] `npm run dev`: my pages work with my demo account
- [ ] They also work in **dark mode** (theme button in the top bar) and on a **phone-sized** window
- [ ] Other roles are sent away from my pages
- [ ] No red errors in the browser console (F12)
- [ ] `npm run build` passes (and updated `view/index.html`)
- [ ] I only changed my own files, or told the team about shared ones
