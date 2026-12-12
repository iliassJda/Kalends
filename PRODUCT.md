# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Busy adults living in Europe who manage their own life admin: personal subscriptions, identity documents, insurance and household contracts. They aren't disorganised. They just lose track of dates that come round once a month or once a decade, and find out only when a charge lands, a contract renews at a higher price or a passport turns out to have expired.

Their job: hand over the remembering, and be told early enough to decide what to do (cancel, renew, switch).

## Product Purpose

Kalends keeps track of everything in a person's life that has a date attached to it, and warns them before anything charges them, expires or rolls over. Success means the user is never caught out by a forgotten charge, an expired document or an automatic renewal, and spends almost no time keeping Kalends up to date.

Tagline: "Life admin, quietly handled."

## Positioning

One calm place for three things people usually track separately or not at all: subscriptions, documents and contracts. You add an item once, and Kalends handles recurrence properly (including month-end and leap-year dates) and sends reminders at the right time. It is a watch-and-warn service, not a budgeting app or a document vault. The documents themselves are optional; a name, a date and an amount are enough.

## Operating Context

- Users add items by hand, from a preset for common ones, or by photographing a document or receipt (the dates and amounts are read for them and confirmed before saving): a name, a key date, an optional recurrence (every N days, weeks, months or years), an optional amount and currency, notes, and an optional file.
- Reminders go out by email, and also as phone or browser notifications once the user installs the app or turns notifications on. By default they come 30, 7 and 1 day before each occurrence, at the user's chosen time in their own time zone. Default rules can be overridden per item.
- Sign-in uses email and password (with registration and password reset), or Google.
- The main app screen is a list of upcoming items, and each item can be added, edited and deleted.
- A spending page shows monthly and yearly subscription totals, subtotals and the next charges. Subscriptions can be marked as no longer used.
- Common subscriptions and contracts have a how-to-cancel guide with a link and short steps.
- Settings has a "Your plan" section: upgrade to Plus (monthly or yearly), or manage billing in Stripe's portal.
- Kalends installs as a PWA on phones and desktops.
- Each person can turn on a private calendar feed (an iCal link with a long random token) to see their items in Google, Apple or Outlook Calendar. The link can be replaced or turned off at any time.
- Each person can turn on a private forwarding address (`<random token>@` the receiving subdomain, received through Resend). Emails forwarded from their own account address, with SPF or DKIM passing, are read by Gemini in the background. The result waits on the home screen to be checked and added, or dismissed. Only the subject and the extracted fields are stored, never the email body or attachments. There is a limit of 20 forwards a day. A forwarded receipt that matches an item the person already tracks (same kind, same or contained name) updates that item instead of adding a copy, and names any price change.
- Every change to an item's amount is kept as price history, written by a database trigger so it can't be made up. Rises show as "Price up" on the upcoming list (last 90 days), as a price history on the item, and on the spending page with what they add per year (last 12 months).
- People can start a household (one each, up to 6 members) and invite others by an emailed link that works for 7 days and only for the invited address. The person who started it manages it: invites, withdraws invites and removes members; anyone can leave, and the earliest-joined member takes over if the manager leaves. Items are private by default; the person who added an item can share it with the household. Any member can see, edit or delete a shared item and open its document (only the person who added it can remove the document), and everyone gets its reminders unless they mute it for themselves. Shared items appear in each member's list, calendar feed and spending totals, labelled "Shared", and forwarded receipts can update them. When someone leaves, the items they shared become private to them again.

## Capabilities and Constraints

- Stack: Next.js 16 (App Router), React 19, Tailwind CSS 4, Supabase (Postgres with row-level security, auth, private storage), deployed on Vercel.
- Item kinds: `subscription`, `document`, `contract`.
- Notification channels today: email and web push. Inbound email (forwarded receipts) arrives through a Resend webhook at `/api/inbound`.
- Defaults: EUR, Europe/Brussels, reminders at 09:00.
- Launch market: the EU, English UI only. Amounts are in euros by default, but any ISO currency code is stored.
- Business model: freemium, decided 10 Dec 2026. **Free**: everything that watches and warns, with no limit on items (tracking, reminders by email and push, spending totals, price-rise alerts, how-to-cancel guides, calendar sync). **Kalends Plus**, €3 a month or €30 a year with no VAT (see below), adds the three features that read things for you or involve other people: scanning a document or receipt, forwarding receipts by email, and shared households. Payments go through Stripe (Checkout and the customer portal; cancelling is self-serve and Plus lasts until the end of the paid period).
- Seller: Kalends is run by Iliass Jdaoudi's Belgian sole proprietorship (enterprise number BE 1045.679.893, the same one used for his web design work), under the small-business VAT exemption scheme: no VAT is charged, prices are just €3 and €30, Stripe Tax stays off, and every Stripe invoice carries the exemption notice in its footer. The €25,000 yearly exemption limit covers all of the enterprise's income together. Seller details live in `src/lib/core/legal.ts`.
- EU 14-day right of withdrawal: Plus only starts after the person ticks that they want it to start straight away and lose that right. The server checks the tick, the time is stored in the Stripe subscription's metadata, and the invoice footer repeats it.
- Legal notice, terms and privacy are one page at `/legal`, linked from the homepage footer, the register page and the upgrade form. Its promises (30 days' notice of a price change, no refund when an account is deleted, minimum age 16, no analytics cookies) are product commitments like the privacy ones below.
- Plus comes from your own subscription or from your household's manager's: one subscription covers the whole household. Starting a household, inviting and joining need the manager to have Plus. If the manager's Plus ends, the household and everything already shared keep working, but nobody new can be invited or join. Without Plus, forwarded emails are ignored (the address is kept, and works again when Plus returns). The database enforces these rules (`my_plus()`, `has_plus()`), not only the UI. Deleting an account cancels its Stripe subscription first.
- Status: live at kalends.me with open sign-up (email and password, Google optional). The earlier waitlist form is retired; its entries stay in the `waitlist` table.
- The homepage lists what Kalends does today ("What it does today."): read dates from a photo, spending totals, how-to-cancel guides, an installable PWA with notifications, calendar sync, receipt forwarding by email, price-rise alerts, shared households. Its intro names the one thing not built yet: native iPhone and Android apps.

## Brand Commitments

- Name: **Kalends**, written with a trailing coloured full stop in the wordmark ("Kalends."). It is signal yellow everywhere.
- Voice: calm, plain, reassuring and lightly literary ("Hand over the remembering", "Add it once. Let it go."). Reminders are described as "calm", never alarming. The copy says what something does in plain words and avoids hype.
- Privacy promises made publicly, which future work must keep true: files live in private storage behind short-lived links; uploading documents is optional; no advertising and no data brokers ("you are not the product"); users can delete their account and all its data in one step.

## Evidence on Hand

- Landing-page copy and a sample "upcoming" card in `src/app/page.tsx`. The items and amounts on the card are illustrative, not real user data.
- There are no customers, testimonials, usage numbers or press yet. Do not invent any of them. Pricing is on the homepage ("Two fares.").

## Product Principles

1. **Add once, then forget.** Every flow should keep the user's effort to the minimum needed to record a date. Ask for anything beyond that only when it is optional.
2. **Warn in time, calmly.** Reminders should come early enough to act on and be worded to inform the user, not to alarm them.
3. **Collect only what's needed.** A name, a date and an amount come first. Documents and extra details stay optional, and privacy promises are treated as product requirements.
4. **Be right about dates.** Recurrence, time zones and edge-case calendar dates must be correct, because a wrong reminder breaks the user's trust.
5. **Be honest about what exists.** The roadmap is presented as the roadmap; features that aren't built are never implied to be live.
