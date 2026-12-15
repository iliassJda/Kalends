<h1 align="center">Kalends<span>.</span></h1>

<p align="center">
  <strong>Life admin, quietly handled.</strong><br>
  Track every subscription, document and contract, and get a calm reminder before anything renews, charges you or expires.
</p>

<p align="center">
  <a href="https://kalends.me"><strong>kalends.me</strong></a> ·
  <a href="https://kalends.me/cancel">Cancel guides</a> ·
  <a href="#run-it-locally">Run it locally</a>
</p>

<p align="center">
  <img src="docs/homepage.png" alt="The Kalends homepage: a split-flap departure board listing Netflix in 3 days, car insurance in 11 days, Adobe CC in 27 days and a passport in 41 days." width="900">
</p>

---

Netflix renews on the 31st. Your passport expires in five years. Car insurance quietly rolls over at a higher price every spring. None of these are hard to remember once; all of them are easy to forget.

Kalends is a small web app that holds those dates for you. Add something once (a name, a date, an amount if there is one) and it tells you 30, 7 and 1 day before it happens, by email and push notification, in your own time zone.

## Features

**Free, no item limit**

- **Subscriptions, documents and contracts** in one list, with proper recurrence: every N days, weeks, months or years.
- **Reminders** by email and web push, at the time you choose, with per-item overrides.
- **Spending totals**: what you pay a month and a year, and a flag on subscriptions you no longer use.
- **Price-rise alerts**: every change to an amount is recorded, so a quiet increase shows up.
- **How-to-cancel guides** for common services, inside the app and as [public pages](https://kalends.me/cancel).
- **Calendar sync**: a private iCal feed for Google, Apple or Outlook Calendar.
- **Installable PWA** on phones and desktops.

**Kalends Plus** (€3 a month; free during the launch, and free for good for everyone who joins before it goes on sale)

- **Scan a document or receipt**: dates and amounts are read from a photo, and you confirm before anything is saved.
- **Forward receipts by email** to a private address; they're read in the background and matched to items you already track.
- **Shared households** of up to 6 people, with private-by-default items you choose to share.

## Things that were fun to get right

- **Dates.** Recurrence is always computed from the original anchor date, so a monthly item on 31 January goes 28 February → 31 March instead of drifting to the 28th forever. Leap years, month ends and time zones are covered by unit tests ([`recurrence.ts`](src/lib/core/recurrence.ts), [`dates.ts`](src/lib/core/dates.ts)).
- **Reminders run in the database.** `pg_cron` calls the reminder endpoint every 15 minutes through `pg_net`, with a shared secret kept in Supabase Vault. No separate worker or queue.
- **Security in Postgres, not only in the UI.** Every table has row-level security. Household sharing and the Plus checks (`has_plus()`, `my_plus()`) are enforced by policies and covered by tests that run against a real local database ([`supabase/tests`](supabase/tests)).
- **Price history nobody can fake.** A trigger writes a row whenever an item's amount changes, so price-rise alerts come from the database, not from client code.
- **Forwarded email, handled carefully.** Only mail from the account's own address with passing SPF or DKIM is accepted. Gemini extracts the fields, and only the subject and those fields are stored, never the body or attachments.
- **Private files.** Uploaded documents live in private storage behind short-lived signed links.

## Tech stack

|                   |                                                                                                          |
| ----------------- | -------------------------------------------------------------------------------------------------------- |
| App               | [Next.js 16](https://nextjs.org) (App Router, Server Actions), React 19, TypeScript                      |
| Styling           | Tailwind CSS 4, one typeface ([Archivo](https://fonts.google.com/specimen/Archivo)) using its width axis |
| Database and auth | [Supabase](https://supabase.com): Postgres with RLS, Auth (email and Google), Storage, `pg_cron`, Vault  |
| Email             | [Resend](https://resend.com), for sending reminders and receiving forwarded receipts                     |
| Notifications     | Web Push (VAPID) through a service worker                                                                |
| AI                | Google Gemini, for reading documents and receipts                                                        |
| Payments          | Stripe Checkout and the customer portal                                                                  |
| Tests             | Vitest: unit tests for the date and business logic, and database tests for the RLS policies              |
| Hosting           | Vercel (EU region)                                                                                       |

## Project layout

```
src/
  app/              Next.js routes: landing page, auth, the app (/app), cancel guides, API routes
  lib/core/         Pure logic with tests: dates, recurrence, reminders, spending, matching, plans
  lib/server/       Server-only code: Supabase clients, email, push, Gemini, billing
  proxy.ts          Session refresh and route protection
supabase/
  migrations/       Schema, RLS policies, triggers and the reminder schedule
  tests/            Tests that run against a local Supabase database
```

## Run it locally

You need Node.js 20+ and Docker (for the local Supabase stack).

```bash
git clone https://github.com/iliassJda/life-admin.git
cd life-admin
npm install

# Start Postgres, Auth, Storage and a local mail inbox
npm run db:start

# Copy the env template and fill in the local URL and keys printed by db:start
cp .env.example .env.development.local

npm run dev
```

Open [localhost:3000](http://localhost:3000). Emails sent locally land in the Mailpit inbox at [localhost:54324](http://localhost:54324) when `MAILPIT_URL` is set.

Only the Supabase variables are needed to sign up and track items. Resend, VAPID, Gemini and Stripe keys switch on email, push, scanning and payments; see [`.env.example`](.env.example) for what each one does.

### Tests

```bash
npm test          # unit tests
npm run test:db   # RLS and household tests against the local database
```

## Feedback

Kalends is live at [kalends.me](https://kalends.me) and built by one person in Belgium. Bug reports, ideas and cancel guides for services that are missing are all welcome in [Issues](https://github.com/iliassJda/life-admin/issues).
