# Deskora

Deskora is a SaaS help desk. Companies sign up, choose a paid plan, and use it to answer customer support tickets with their team.

This is a frontend prototype for the Modern Software Development course, built with **React + Vite**. There is no backend or database yet: all data is saved in the browser (localStorage), and payments are demo only. It has three AI features for support staff: **Sentiment Analysis** (Ahmed), **Smart Ticket Routing** (Anas) and the **Quality Supervisor** (Hassan). They use one small shared local proxy (`server/`) that starts with `npm run dev` and calls Google Gemini; without it they use clearly labelled simulated rules. See AGENTS.md and server/README.md.

---

## 1. Just want to look at it?

Open the **`view`** folder and double-click **`index.html`**. The whole app opens in your browser. No install needed.

`view/index.html` always holds the latest work on that branch, so to review someone's work: switch to their branch (`git checkout their-branch` and `git pull`) and double-click `view/index.html`.

- **Demo logins** (password `demo1234` for all, or use the buttons on the login page):
  - Super Admin: `super@deskora.app`
  - Company Admin: `demo@deskora.app`
  - Support Agent: `lena@acmecloud.example`
  - Customer: `jordan@northwind.example`
- **Start page:** opening Deskora shows the **Login** page with the 4 demo accounts. The landing page is at `#/home`. Logging out returns to the Login page.
- **Role dashboards (integrated):** log in with a demo account and you land on your role's dashboard: `/app/super-admin`, `/app/company-admin`, `/app/agent` or `/app/customer`. All four share one demo database in localStorage, so a ticket created by the customer, assigned by the admin and answered by the agent shows up everywhere. You can also pick a role without a password at `#/roles`. Old addresses (`/admin`, `/company`, `/agent`, `/customer`, `/platform`, `/portal`) redirect to the new ones.
- **Demo card at signup:** `4242 4242 4242 4242`, any future date, any 3 digits. No real payment is made.

> ⚠️ There are two `index.html` files. Open **`view/index.html`** to see the app. The `index.html` in the main folder is only Vite's starting file and shows a blank page if you double-click it.

> 👉 **Building one of the four dashboards?** Read [INTEGRATION_GUIDE.md](INTEGRATION_GUIDE.md): roles, routes, the shared API, notifications, components and how to connect your pages.

---

## 2. Set up to work on the code (once)

You need [Node.js](https://nodejs.org) 18 or newer and Git.

```bash
git clone https://github.com/ah1512004-maker/deskora-first-repo.git
cd deskora-first-repo
npm install
```

## 3. Run it while you work

```bash
npm run dev
```

Open **http://localhost:5173**. Leave the terminal running: every time you save a file, the browser updates by itself.
To stop it, press `Ctrl + C` in the terminal.

**Real AI (optional):** copy `.env.example` to `.env.local` and put your own Gemini API key after `GEMINI_API_KEY=` (or use `<home folder>/.deskora-secrets/gemini.env`). `.env.local` is git-ignored: never commit or share the key. The terminal then shows "AI proxy: ... (API key found)". Without a key the app works the same with simulated AI.

---

## 4. How we work as a team (please read)

Each person works on **their own branch**. Nobody works directly on `main`.

**First time only: create your branch**

```bash
git checkout main
git pull
git checkout -b your-name
```

**Start of the day: get the latest code**

```bash
git checkout main
git pull
git checkout your-branch        # for example: ahmed, anas, hassan
git merge main                  # bring the latest main into your branch
npm install                     # only needed if package.json changed
```

**Save and share your work**

```bash
npm run build                   # puts your new work into view/index.html
git add .
git commit -m "Short description of what you changed"
git push origin your-branch
```

Then open a **Pull Request** on GitHub from your branch into `main`. The team reviews it by opening `view/index.html` on your branch before it goes into `main`.

> ✅ **Always run `npm run build` before you commit.** It puts your new work into `view/index.html`, so everyone can see and review it with a double-click, without installing anything.

**Rules to avoid conflicts**

1. Tell the team which page you are working on, so two people don't edit the same file.
2. Keep each commit small and about one thing.
3. `src/styles.css`, `src/App.jsx` and `src/data/api.js` are shared by everyone. Keep changes there small, and say in the group when you change them.
4. Before pushing, run `npm run dev` and check that your page still opens.
5. If Git shows a conflict in `view/index.html`, don't fix it by hand. Just run `npm run build` again, then `git add .` and `git commit`. The file is always rebuilt from the code.

---

## 5. Where is each page?

All the code is in the `src` folder. **To change a page, open its file below, edit it, and save.**

### Public website (before login)

| Page | Address | File |
|---|---|---|
| Home (landing page) | `/` | `src/pages/marketing/Home.jsx` |
| Pricing | `/pricing` | `src/pages/marketing/Pricing.jsx` |
| Log in | `/login` | `src/pages/marketing/Login.jsx` |
| Sign up (3 steps) | `/signup` | `src/pages/marketing/Signup.jsx` |
| Page not found | any wrong address | `src/pages/marketing/NotFound.jsx` |
| Top menu and footer | all pages above | `src/components/MarketingLayout.jsx` |

### The app (after login)

| Page | Address | File |
|---|---|---|
| Dashboard | `/app` | `src/pages/app/Dashboard.jsx` |
| Ticket list | `/app/tickets` | `src/pages/app/Tickets.jsx` |
| One ticket (conversation and reply) | `/app/tickets/:id` | `src/pages/app/TicketDetail.jsx` |
| New ticket | `/app/tickets/new` | `src/pages/app/NewTicket.jsx` |
| Customers | `/app/customers` | `src/pages/app/Customers.jsx` |
| Team | `/app/team` | `src/pages/app/Team.jsx` |
| Knowledge base list | `/app/knowledge` | `src/pages/app/KnowledgeBase.jsx` |
| Write or edit an article | `/app/knowledge/new` | `src/pages/app/ArticleEditor.jsx` |
| Settings | `/app/settings` | `src/pages/app/Settings.jsx` |
| Billing | `/app/billing` | `src/pages/app/Billing.jsx` |
| Side menu and top bar | all app pages | `src/components/AppLayout.jsx` |

### Super Admin dashboard (manages the whole platform)

UI only for now: sample data from `src/data/adminMock.js`, buttons don't do anything yet, and there is no login check.

| Page | Address | File |
|---|---|---|
| Dashboard overview | `/admin` | `src/pages/admin/AdminDashboard.jsx` |
| Companies management | `/admin/companies` | `src/pages/admin/CompaniesManagement.jsx` |
| Subscription plans management | `/admin/plans` | `src/pages/admin/SubscriptionPlans.jsx` |
| Platform users management | `/admin/users` | `src/pages/admin/PlatformUsers.jsx` |
| Payments & revenue | `/admin/payments` | `src/pages/admin/PaymentsRevenue.jsx` |
| Platform settings | `/admin/settings` | `src/pages/admin/PlatformSettings.jsx` |
| Side menu | all admin pages | `src/components/AdminLayout.jsx` |

### Role dashboards (Company Admin, Support Agent, Customer)

UI only, like the Super Admin dashboard: sample data from `src/data/roleMock.js`. Only the overview pages are built. The other side-menu links open a "coming soon" page. A **View as** bar at the top of every dashboard switches between the four roles.

| Dashboard | Who it is for | Address | File |
|---|---|---|---|
| Company Admin | The company owner who uses Deskora for customer support | `/company` | `src/pages/company/CompanyDashboard.jsx` |
| Support Agent | The employee who answers customers | `/agent` | `src/pages/agent/AgentDashboard.jsx` |
| Customer | The customer who has a problem | `/customer` | `src/pages/customer/CustomerDashboard.jsx` |

Shared by all four dashboards:

| File | What it does |
|---|---|
| `src/components/RoleLayout.jsx` | Side menu, top bar and **View as** bar |
| `src/components/DashboardUi.jsx` | Number cards, ring chart, progress bars, status pills |
| `src/styles/dashboards.css` | Dashboard-only styles (kept apart from `styles.css`) |
| `src/pages/shared/ComingSoon.jsx` | Placeholder for pages that aren't built yet |

### Customer help center (public)

| Page | Address | File |
|---|---|---|
| Help center home | `/help/acme` | `src/pages/portal/HelpCenter.jsx` |
| One help article | `/help/acme/articles/:id` | `src/pages/portal/HelpArticle.jsx` |

> Addresses in the browser have a `#` in front, for example `http://localhost:5173/#/app/tickets`.

### Other important files

| File | What it does |
|---|---|
| `src/App.jsx` | The list of all pages and their addresses (the routes) |
| `src/styles.css` | All the design: colors, light and dark mode, layout, mobile |
| `src/components/ui.jsx` | Small shared pieces: badges, avatars, pop-up windows, alerts, form fields |
| `src/components/BarChart.jsx` | The chart on the dashboard |
| `src/components/PlanCards.jsx` | The pricing cards (used on Pricing, Sign up and Billing) |
| `src/data/api.js` | **All data functions** (get tickets, create customer, log in, …) |
| `src/data/seed.js` | The demo data: company, tickets, customers, articles |
| `src/data/plans.js` | Plan names, prices and limits |
| `src/data/store.js` | Saves the data in the browser |
| `src/lib/theme.jsx` | The dark and light mode button |

---

## 6. Common tasks

### Change text on a page
Open the page's file (see the tables above), find the text, change it and save.

### Change colors
Open `src/styles.css`. At the top there are two blocks:
- `:root { … }` holds the **light mode** colors.
- `[data-theme="dark"] { … }` holds the **dark mode** colors.

For example, `--accent` is the main purple. Change it in both blocks.

### Change the demo data (tickets, customers, articles)
Edit `src/data/seed.js`. Then, to see the new data, open the app and go to **Settings → Reset all data**. The old data is kept in your browser until you reset it.

### Change plan prices
Edit `src/data/plans.js`.

### Add a new page
1. Create a file, for example `src/pages/app/Reports.jsx`:

   ```jsx
   import { PageHeader } from '../../components/ui.jsx';

   export default function Reports() {
     return (
       <>
         <PageHeader title="Reports" subtitle="Our new page." />
         <div className="card">Hello from the new page!</div>
       </>
     );
   }
   ```

2. Add it to `src/App.jsx`:

   ```jsx
   import Reports from './pages/app/Reports.jsx';
   // … then inside the /app routes:
   <Route path="reports" element={<Reports />} />
   ```

3. To show it in the side menu, add a line to the `links` list in `src/components/AppLayout.jsx`:

   ```jsx
   { to: '/app/reports', label: 'Reports', icon: ChartColumn },
   ```

   Icons come from [lucide.dev/icons](https://lucide.dev/icons). Import the one you use at the top of the file.

### Get or save data on a page
Pages never touch the storage directly. They call functions from `src/data/api.js`:

```jsx
import { listTickets } from '../../data/api.js';
import { useQuery } from '../../lib/hooks.js';

const { data, loading, error } = useQuery(() => listTickets({ status: 'open' }));
```

`useQuery` reloads by itself whenever data changes. To add a new kind of data, add a new function in `api.js`. When we add a real backend later, only `api.js` will change and the pages stay the same.

### Useful ready-made CSS classes
`card`, `btn btn-primary`, `btn btn-outline`, `btn btn-text`, `table`, `form`, `badge`, `muted`, `page-header`. Look at an existing page to see how they are used.

---

## 7. Put your new work in the review file

After every change you want the team to see:

```bash
npm run build
git add .
git commit -m "What you changed"
git push origin your-branch
```

`npm run build` turns all the code into one file, **`view/index.html`**. Reviewers double-click that file to see your work. Never edit `view/index.html` by hand: change the code in `src`, then build again.

---

## 8. Problems?

| Problem | Fix |
|---|---|
| `view/index.html` shows old work | Run `npm run build` again and refresh the page. |
| Blank white page | Press `F12` and open the **Console** tab to see the red error. It names the file and line. |
| `npm` is not recognized | Install Node.js, then close and open the terminal again. |
| Old data or a strange state | In the app: **Settings → Reset all data**. Or in the browser: `F12` → Application → Local Storage → clear. |
| Page doesn't update | Check that `npm run dev` is still running, then press `Ctrl + F5`. |
| Git says "conflict" | Open the file, keep the right lines, delete the `<<<<<<<`, `=======` and `>>>>>>>` markers, then `git add .` and `git commit`. Ask the team if unsure. |
