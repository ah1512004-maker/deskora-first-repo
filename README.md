# Deskora

Deskora is a SaaS help desk. Companies sign up, choose a paid plan, and use it to answer customer support tickets with their team.

This is a frontend prototype for the Modern Software Development course. It is built with **React + Vite**. There is no backend or database yet: all data is saved in the browser (localStorage), and payments are demo only.

## Features

- Landing page, pricing (Starter, Growth, Business), login and a 3-step signup with a 14-day trial
- Dashboard with ticket statistics, a 7-day chart and recent activity
- Tickets: search, filters, create, status, priority, assignee, tags
- Ticket details: conversation history, replies and internal notes
- Customers, team members with roles and seat limits, knowledge base
- Settings and billing (change plan, card, invoices, cancel)
- A public help center for each company, for example `/help/acme`
- Dark and light mode, responsive layout

## How to run

You need [Node.js](https://nodejs.org) 18 or newer.

```bash
git clone https://github.com/ah1512004-maker/deskora-first-repo.git
cd deskora-first-repo
npm install
npm run dev
```

Then open http://localhost:5173.

**Demo login:** `demo@deskora.app` / `demo1234`, or click **Try the live demo** on the home page.
**Demo card at signup:** `4242 4242 4242 4242` with any future expiry date. No real payment is made.

## Project structure

- `src/data/api.js` – all data functions. Replace these with real API calls when a backend is added.
- `src/data/seed.js` – demo company, tickets and customers
- `src/pages/` – marketing, app and help center pages
- `src/components/` – layouts and shared UI
- `src/styles.css` – all styles, including the light and dark themes
