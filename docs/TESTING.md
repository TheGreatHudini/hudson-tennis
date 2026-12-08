# Testing report and remaining limitations

Verified locally on December 7, 2026 (Pacific time).

## Implemented and tested

- Production frontend build, server TypeScript checks, lint, and Cloudflare Pages Function compilation.
- 20 unit/API-boundary checks: request validation, pricing formatting, origin checks, verified identity, administrator denial, rate limiting, honeypot, failed/wrong-host/replayed Turnstile responses, and safe missing-configuration behavior.
- 36 actual PostgreSQL/PGlite checks: migration, prelaunch gating, pending semantics, duplicate requests, administrator authorization, approved courts, equipment, overlaps and buffer, direct exclusion constraint, payments/refunds/idempotency, rate limits, anonymous/authenticated access denial, RLS, weather, prepaid packages, balance deductions/corrections, blocklist, atomic settings audit, manual booking rollback, blocked dates, and pending limits.
- 34 Chromium desktop/mobile checks: all required public pages, admin sign-in page, navigation, keyboard FAQ, public pricing/record restrictions, prelaunch request gating, no horizontal overflow, and screenshots.
- 6 additional authenticated UI tests with isolated fixtures: parent request submission and pending confirmation, all dashboard tabs, approval interaction, and customer security settings on desktop and mobile.
- Production dependency audit: no known vulnerabilities reported at the time of testing.
- Homepage desktop/mobile and dashboard mobile screenshots visually inspected.

These layers test different boundaries. Authenticated browser fixtures simulate the provider/API responses; they are not evidence of real email delivery or hosted persistence. PGlite runs the SQL but is not a live multi-connection Supabase concurrency test. The GiST exclusion constraint is exercised directly, and critical mutations use transaction locks.

## Implemented but requiring hosted configuration and verification

Supabase migration, email OTP, Turnstile integration, authenticated dashboard persistence, public interest/booking submission, live review submission, and Cloudflare runtime deployment. No hosted Supabase schema was changed; both available connected accounts listed zero projects. Supabase security advisors could not be run. The owner elected to connect Supabase later.

## External setup required

Existing project access, publishable key, server service-role secret, Turnstile site/secret keys, production SMTP, actual site URL, owner auth user/admin membership, and Cloudflare Pages Git connection. Secrets belong in provider settings, never Git. No paid service, domain purchase, or payment processor was activated.

## Business information still awaiting confirmation

Court commercial-use permission, licensing, insurance and finalized waiver, age/account eligibility, verified contact, final pricing/policies, unverified athletic records and placements, and real photographs. Legal pages are labeled drafts. Proposed courts and unapproved durations remain disabled.

## Deliberate limitations / remaining work

- Recurring requests store preferences and approval status. Automatic generation of a whole recurring series is not implemented; create/approve each appointment separately.
- Weather supports batch cancellation without package deduction. Rescheduling is per appointment; bulk date-shift and automatic email notification are not implemented.
- Email OTP is implemented through Supabase Auth. Booking confirmations, reminders, and weather notices must currently be communicated manually. Google Calendar synchronization is not implemented.
- Manual appointments require an existing email-verified customer; the admin cannot bypass email verification by inventing a customer identity.
- No customer portal for package balances; the dashboard shows remaining lessons for the owner to communicate. A group package is recorded for the booking's adult payer and participant count, not separate accounts for each child.
- Final waiver signing/storage, a finalized retention/deletion workflow, and insurance/legal review remain outside the current implementation.
- Complex court hours and public content use JSON settings; a dedicated visual schedule/content editor would improve convenience.
- Prerendered public HTML uses source content and safe prelaunch state. Runtime database edits update the interactive site; redeploy/update source to keep static copy and metadata aligned.
- Revenue uses a manual ledger and is not tax/accounting software. Dashboard reads are paginated, but there is no large-business reporting warehouse.
- No invasive fingerprinting; spam protection reduces abuse but cannot eliminate it.

Do not describe the project as a verified live production deployment until the setup and hosted launch checks pass.
