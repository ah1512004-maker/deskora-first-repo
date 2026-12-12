# AGENTS.md

A guide to Deskora for AI agents working in this repo.

## 1. Product

Deskora is a SaaS help desk. A company uses it to answer its customers' support tickets as a team.

- **Problem it solves:** support requests are hard to track. Deskora puts every customer question in one ticket list, so a team can assign, answer and follow up on each ticket.
- **Who buys it:** companies. They sign up, choose a paid plan and pay for it.
- **Who uses it:**
  - **Company Admin:** the company owner. Runs the team, the settings and the billing.
  - **Support Agent:** an employee who answers tickets.
  - **Customer:** a person with a problem. Opens tickets and reads the help center.
  - **Super Admin:** the Deskora team. Manages all companies, plans and payments on the platform.

This repo is a **frontend prototype** (a course project). There is no backend or database yet: all data is saved in the browser (localStorage), and payments are demo only.

## 2. Users & channels

## 3. What exists now

## 4. Tech & structure

## 5. How to run & test

**See the app without installing anything:** open `view/index.html` in a browser (double-click it). It holds the latest build of the current branch. The `index.html` in the root is only Vite's start file and shows a blank page.

**Run it for coding:**

1. Install Node.js 18 or newer.
2. In the repo root, run `npm install` (once, and again when `package.json` changes).
3. Run `npm run dev` and open http://localhost:5173. The page reloads on every save. Addresses use a `#`, for example `http://localhost:5173/#/roles`.

**Before every commit:** run `npm run build`. It rebuilds `view/index.html` from `src`, so teammates can review the work with a double-click. Never edit `view/index.html` by hand.

**Demo logins** (password `demo1234` for all, or click the buttons on the Login page):

| Role | Email |
|---|---|
| Super Admin | `super@deskora.app` |
| Company Admin | `demo@deskora.app` |
| Support Agent | `lena@acmecloud.example` |
| Customer | `jordan@northwind.example` |

**`#/roles` page:** pick one of the 4 demo accounts without typing a password.

**How to test:** there are no automatic tests yet. Test by hand:

1. Log in as each of the 4 roles and check that the role's dashboard opens and the pages you changed work.
2. Keep the browser console open (`F12` → **Console**). Any red error names the file and line.
3. All roles share one demo database, so a ticket created by the Customer should also appear for the Company Admin and the Agent.
4. If the data looks old or broken, log in as Company Admin and go to **Settings → Reset all data**. Or clear it in the browser: `F12` → Application → Local Storage.

## 6. Team workflow

## 7. Rules for the agent
