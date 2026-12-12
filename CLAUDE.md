# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Deskora is a frontend-only prototype of a SaaS help desk (university course project, team of several people). React 19 + Vite 8 + react-router-dom 7 + lucide-react icons. There is **no backend, no database, no tests and no linter**: all data lives in the browser's localStorage, and payments are fake (demo card `4242 4242 4242 4242`; demo login `demo@deskora.app` / `demo1234`).

## Commands

```bash
npm install        # once, and again whenever package.json changes
npm run dev        # dev server at http://localhost:5173 (routes are hash-based: /#/app, /#/admin, ...)
npm run build      # vite build (single-file) then copies dist/index.html -> view/index.html
```

There is no test or lint script. To verify a change, run `npm run build` (catches import/syntax errors) and open the affected routes in `npm run dev`.

## Git workflow (team rules)

- Each teammate works on their own branch (`hassan`, `ahmed`, `Anas`); nobody commits to `main`. Work reaches `main` only through a GitHub Pull Request reviewed by the team.
- **Always run `npm run build` before committing** so `view/index.html` contains the latest work. Reviewers open `view/index.html` by double-click (no install), so it must be committed with every change. Never edit `view/index.html` by hand; on a merge conflict in it, just rebuild and commit.
- `src/App.jsx`, `src/styles.css` and `src/data/api.js` are shared by everyone: keep edits there small and mention them to the team.
- To bring `main` into a branch: `git fetch origin` then `git merge origin/main`.

## Architecture

**Entry and routing.** `src/main.jsx` seeds the local DB (`ensureDb()`), applies the saved theme, and renders `<App>` inside a `HashRouter` (hash routing is what lets the single-file build work from `file://`) and `AuthProvider`. `src/App.jsx` holds every route. Route groups each have their own layout component that renders an `<Outlet>`:
- `/`, `/pricing`, `/login`, `/signup`: public site in `MarketingLayout`
- `/app/*`: the real, working company app in `AppLayout`, wrapped in `RequireAuth` (Billing also has `RequireRole(['owner','admin'])`)
- `/help/:slug/*`: public customer help center (no layout component; `HelpShell` lives in `pages/portal/HelpCenter.jsx`)
- `/admin/*`, `/company/*`, `/agent/*`, `/customer`: role dashboards, **UI only** (see below)

**Data layer: pages never touch storage directly.**
- `src/data/store.js` is a tiny localStorage "database" (`readDb`, `mutate`, session user id) with a change-listener bus that also fires on `storage` events from other tabs.
- `src/data/api.js` is the only API: every function is `async`, resolves the logged-in user via `session()`, scopes everything to that user's company, checks roles/plan limits, and throws `ApiError` with a user-facing message. It is written to be swapped for `fetch()` calls later without touching pages. New kinds of data get a new function here.
- `src/lib/hooks.js` `useQuery(fn, deps)` runs an api call and **re-runs it automatically on any DB change**, so after a mutation pages update without manual refetching. `useAction` wraps mutations with `busy`/`error` state.
- `src/data/seed.js` builds the demo data. The DB key is versioned (`deskora_db_v2` in store.js); after changing the seed's shape, bump the key or use Settings → Reset all data, because old data stays in localStorage.
- `src/data/plans.js` defines plans and feature gating (`planAllows(plan, 'knowledgeBase' | 'reports')`). Pages and `AppLayout` use it to lock features.

**Auth and roles.** `lib/auth.jsx` exposes `useAuth()` → `{ me: { user, company } | null, loading }`. Company user roles are `owner`, `admin`, `agent` (`ROLE_LABELS` in `lib/format.js`).

**Role dashboards (UI only).** `/admin` (Super Admin), `/company` (Company Admin), `/agent` (Support Agent) and `/customer` use hard-coded sample data from `src/data/adminMock.js` and `src/data/roleMock.js`. They do not use `api.js` or auth, and their buttons have no handlers. Shared pieces:
- `components/RoleLayout.jsx`: sidebar, top bar and the "View as" switcher. `AdminLayout`, `pages/company/CompanyLayout.jsx` and `pages/agent/AgentLayout.jsx` are thin wrappers that pass in their links.
- `components/DashboardUi.jsx`: `StatCard`/`AdminStat`, `Donut`, `Meter`, `StatusPill`, `DashboardSwitcher`, and money/number/date formatters.
- `styles/dashboards.css`: imported by the dashboard layouts, not by `main.jsx`, so it loads before `styles.css`. Rules that override `styles.css` need higher specificity (for example `.stat-grid.admin-stats`).
- Sidebar links that are not built yet route to `pages/shared/ComingSoon.jsx`. In `App.jsx` they are generated from the exported `COMPANY_LINKS` / `AGENT_LINKS` arrays.
- `view/dashboards.html` is a hand-written static shortcut page (the build only overwrites `view/index.html`) that links to `index.html#/admin`, `#/company`, and so on.

**Styling.** One global stylesheet, `src/styles.css`, with design tokens as CSS variables: `:root` holds light mode and `[data-theme="dark"]` holds dark mode (toggled by `lib/theme.jsx`). Any new color must be defined in both blocks. Reuse the existing classes (`card`, `btn btn-primary|outline|text`, `table`, `stat-grid`/`stat`, `page-header`, `badge`, `help-*`) and shared components in `components/ui.jsx` (`PageHeader`, `Field`, `Modal`, `Alert`, `EmptyState`, `StatusBadge`, `PriorityBadge`, `Avatar`) instead of adding new ones. Tables collapse into stacked cards below 700px using `data-label` attributes on `<td>`.

`README.md` has a route-to-file table for every page; keep it updated when adding pages.
