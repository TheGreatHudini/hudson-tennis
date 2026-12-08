# Setup and deployment

## 1. Connect the existing Supabase project later

Find the `hudson-tennis` project in Supabase, or reconnect the plugin to the account that owns it. Do not create a paid project or branch. Inspect the existing schema first: this migration expects the application table names to be unused. Back up any existing data before applying migrations.

Apply `supabase/migrations/20261208010905_initial_coaching_platform.sql` using Supabase's SQL editor on the intended project, or use the migration CLI after reviewing its current help and explicitly linking the intended project. It creates prelaunch settings, proposed disabled courts, confirmed 60-minute rates, disabled unapproved durations, packages, and racket inventory. It does not create users or assume court permission.

Run Supabase Security/Performance Advisors after applying. Verify RLS and grants for all new tables. All business table access and privileged RPCs are service-only; authenticated customers and administrators access them through the validated Pages API. Do not add broad browser grants or policies to make the dashboard work.

## 2. Email authentication and Turnstile

Enable email authentication with email confirmation. Configure the email template to display a one-time code using `{{ .Token }}`; the UI accepts an OTP code, not a password. Configure the Site URL and allowed redirect URLs for your real Pages domain.

Configure production SMTP before accepting public requests. Supabase's default sender is restricted to project-team email addresses and is not intended for production. A free SMTP option may require a verified sender/domain; availability and $0 eligibility must be checked when selecting it. No provider or paid plan has been activated. See [Supabase SMTP documentation](https://supabase.com/docs/guides/auth/auth-smtp).

Create a free Cloudflare Turnstile widget for the real hostname. Enable Turnstile CAPTCHA in Supabase Auth with the secret key, and keep Auth's email rate limits enabled. The browser uses the site key for both email verification and request submission. Each submission gets a separate challenge. The request API also verifies the hostname and prevents token replay.

## 3. Environment variables

Copy `.env.example` to `.env.local` for frontend development. Never commit it.

| Variable                        | Where                  | Purpose                                                    |
| ------------------------------- | ---------------------- | ---------------------------------------------------------- |
| `VITE_SUPABASE_URL`             | Build                  | Project API URL                                            |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Build                  | Public publishable key, never the service role             |
| `VITE_TURNSTILE_SITE_KEY`       | Build                  | Public widget site key                                     |
| `VITE_SITE_URL`                 | Build                  | Full HTTPS site URL, no trailing slash                     |
| `SUPABASE_URL`                  | Pages server binding   | Same project API URL                                       |
| `SUPABASE_SERVICE_ROLE_KEY`     | Pages encrypted secret | Server-only database access                                |
| `TURNSTILE_SECRET_KEY`          | Pages encrypted secret | Server-side challenge verification                         |
| `PUBLIC_SITE_URL`               | Pages server binding   | Full published site URL; used to verify Turnstile hostname |
| `RATE_LIMIT_SALT`               | Pages encrypted secret | Long random secret used to hash IP addresses               |

Never prefix a server secret with `VITE_`. Generate a random salt using a password manager. Do not paste secrets into GitHub issues, source files, screenshots, or chat.

## 4. Administrator setup

In Supabase Authentication, create/invite the owner's verified user. Copy that user's UUID and run the following in the trusted SQL editor, replacing the placeholder:

```sql
insert into public.administrators(user_id)
values ('OWNER_AUTH_USER_UUID');
```

Open `/admin` and request the email code. Admin sign-in does not create new users. A verified ordinary customer still receives `403` from admin APIs. Do not use editable user metadata for authorization. To remove administrator access, delete the administrator row; every API request checks current membership.

## 5. Cloudflare Pages — GitHub deployment

1. Connect `TheGreatHudini/hudson-tennis` in Cloudflare Pages using Git integration.
2. Choose branch `main`, repository root, build command `npm run build`, output directory `dist`, Node.js 24.
3. Set build variables and server bindings/secrets above for the correct environment. Do not share production credentials with untrusted preview branches.
4. Deploy to the free `pages.dev` address. No custom domain purchase is required.
5. Set both site URL variables to that actual address and rebuild so canonical URLs, social images, sitemap, and QR links use it.
6. Keep the `functions/` directory in the repository: Cloudflare builds `/api/coach` as a Pages Function. A drag-and-drop static upload alone does not install the backend.
7. Test deep links, headers, `/api/coach`, OTP delivery, Turnstile, and admin/customer access on the deployed domain before accepting interest registrations.

Public routes have static HTML files. Cloudflare's native SPA fallback handles unmatched routes. There is deliberately no wildcard rewrite that would replace assets or page metadata. [Cloudflare routing documentation](https://developers.cloudflare.com/pages/configuration/serving-pages/).

For local API testing, put server bindings in ignored `.dev.vars`, then run:

```sh
npm run build
npx wrangler pages dev dist
```

Use provider test keys only in a local/test environment; configure the matching permitted hostname. Do not publish test keys or mocked integrations as live functionality.

## 6. First business configuration

In Settings, set real weekly availability, court hours, approved court permissions, and business contact details. Use the weekday checkboxes and time fields for court hours, and the weekday/date controls for availability. All hours are Pacific. Date-specific overrides take precedence over weekly hours. No default teaching hours are assumed.

Register a test parent email and submit an interest. Before enabling live mode, complete every launch check. Then test requests and approvals using clearly labeled test data and a legitimately approved court configuration. Confirm two overlapping approvals cannot both succeed.

Package purchases are accounting records, not payment collection. Record actual cash or eligible business Venmo receipts separately. Group purchases represent all participants in the booking, and the total is the per-participant package price multiplied by participant count. Booking and status emails use the existing Brevo integration when its server settings are configured. Verify real delivery before relying on it; contact customers directly if delivery fails. Scheduled reminders are not implemented.
