# Hudson Tennis Coaching

A custom React + Vite + TypeScript website and Supabase-backed coaching management platform, prepared for Cloudflare Pages. **Starts in prelaunch. No purchases, subscriptions, or paid bookings have been activated.**

## Start here

Your source code is saved in this repository. Supabase can be connected later. Without configuration the public site works, but online requests and administrator sign-in are clearly unavailable; nothing pretends to be saved.

- [Setup and deployment](docs/SETUP.md)
- [Launch checklist](docs/LAUNCH.md)
- [Content and photography guide](docs/CONTENT.md)
- [Testing and remaining limitations](docs/TESTING.md)
- [Desktop preview](docs/home-desktop.png) / [mobile preview](docs/home-mobile.png)
- [Dashboard preview — isolated test data](docs/dashboard-mobile.png)

## Preview on your computer

Install Node.js 24, open a terminal in this folder, then run:

```sh
npm ci
npm run dev
```

Open the local address printed in the terminal. This previews the frontend. To test the real API locally, follow SETUP.md and use Cloudflare's local Pages server.

## What is included

- Responsive public pages, custom tennis illustrations, photography slots, verified-only season records, pricing, FAQs, legal drafts, and prelaunch interest registration.
- Passwordless email verification and a genuine booking-request API. Turnstile verification, replay protection, hashed-IP/user rate limits, duplicate detection, pending limits, blocklist, and manual approval.
- PostgreSQL migration with RLS and explicit grants. Browser users cannot read customer tables or invoke privileged operations. The server validates identity and administrator membership.
- Atomic approval, buffer-aware overlap exclusion, approved court/hours checks, configurable availability, blocked dates, daily teaching limit, and racket inventory checks. Pending requests never reserve time.
- Private dashboard: requests, day/week/month calendar, existing-customer manual appointments, rescheduling, customer notes, security flags, prepaid packages, audited balance corrections, cash/Venmo payment and refund ledger, revenue totals, CSV export, weather cancellation, review approval, settings, and downloadable referral QR.
- Public page prerendering, per-page metadata, social preview PNG, favicon, structured data, sitemap generation once a site URL is supplied, security headers, and Cloudflare Pages Function configuration.

## Checks

```sh
npm run typecheck
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:browser
npm run test:flows
npx wrangler pages functions build --outdir .wrangler/compiled
```

`test:flows` uses isolated browser fixtures, never real customers. Database tests run the actual migration and business functions in local PostgreSQL via PGlite. They do not establish that a hosted Supabase project is configured correctly.

## Important boundaries

This is a tested local implementation, **not a verified live business deployment**. Connect Supabase, Cloudflare Turnstile, production email delivery, and Cloudflare Pages; provision an administrator; then complete the launch checklist and hosted acceptance tests. Both connected Supabase accounts returned no projects during this build, so no hosted migration or security-advisor run was possible. The owner chose to add Supabase later.

Advanced automated recurring appointment generation, automated customer notifications, and Google Calendar synchronization are not implemented. Recurring preferences are stored for review; each appointment is approved separately. Legal documents are drafts, not final participation releases. See TESTING.md for the full status.
