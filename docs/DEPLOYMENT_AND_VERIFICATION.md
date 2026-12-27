# Deployment & Verification

## Build

```shell
cargo build --release      # single native binary, migrations embedded
npm run build              # frontend assets into public/build
```

## Run (any persistent server)

The binary is a persistent Axum/Tokio server (not serverless). It needs
`public/`, `resources/views/`, `storage/` next to it and:

```ini
APP_ENV=production
APP_DEBUG=false
APP_KEY=base64:...
APP_URL=https://...
DB_CONNECTION=postgres
DATABASE_URL=postgres://...
DEMO_MODE=true
```

Migrations + seed: `./dental-clinic-template migrate --force && ./dental-clinic-template db:seed --force`.
Scheduler: run `./dental-clinic-template schedule:work` (or cron `schedule:run` every
minute) so the hourly demo reset executes. The reset is transactional and no-ops
when `DEMO_MODE=false`. Queue worker: `./dental-clinic-template queue:work`.

### Hardening in production

- Rate limits are per client (user id, or IPv4/IPv6 /64 for guests) and counted in
  the default cache store: booking POSTs 10/min, admin/demo logins 10/min
  (plus the built-in 5/min `auth.attempt` throttle), availability 120/min.
- `Content-Security-Policy`, `Referrer-Policy`, and `Permissions-Policy` ride on
  every response via the global `hardened_headers` middleware; keep them when
  proxying through a CDN (and let HSTS terminate at the platform).

### Hosting constraint (important)

Vercel, Netlify and other serverless hosts **cannot** run this binary: they have no
persistent process, no TCP listener, and no scheduler/queue worker. The supported
paths are Laravel Cloud, Fly.io, Render, Railway, or a VPS.

For the public live demo used by the 360-degree verification, this repository also
ships `site/` — a spec-identical Next.js mirror of the storefront/booking/admin
product that CAN run on Vercel (serverless + Neon Postgres via the marketplace +
Vercel Cron for the hourly reset). The mirror and the Rust app share the same
design, schema shape, seed data, booking rules, admin locks, and SEO layers, so the
live URL demonstrates the same product. The Rust binary remains the canonical
implementation for persistent hosts.

## Vercel auto-deploy (GitHub Actions)

1. Host manually once with the Vercel CLI (`vercel link`, `vercel deploy` from
   `site/`), which produces the project + org IDs.
2. Store repository secrets: `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`.
3. `.github/workflows/deploy.yml` deploys `site/` to production **only on pushes to
   `main`**.

## Live deployment (Vercel)

- Production URL: https://site-mauve-zeta-39.vercel.app (stable alias: the primary domain shown by `vercel ls`)
- Stack: `site/` Next.js 16.5.3 + Neon Postgres (Vercel Marketplace) + GitHub Actions auto-deploy
- Auto-deploy: GitHub Actions `deploy.yml` runs `vercel pull/build/deploy --prebuilt --prod` from `site/` **only on pushes to `main`** (secrets: `VERCEL_TOKEN`, `PROJECT_ID`, `TEAM_ID`)
- Demo reset: lazy hourly reset (advisory-lock guarded) + daily cron safety net `/api/cron/reset-hourly` (Hobby plan limits crons to daily)
- First audit (2026-12-27): all storefront pages 200; `/admin/dashboard` redirects guests (307); CSP/HSTS/X-Frame-Options/Referrer-Policy present; booking 201 → same-slot second booking → friendly 422; `/api/account/password` 403; demo login 303; llms.txt/robots.txt/sitemap.xml/services.json served with AI-crawler allowances

## Verification checklist (360-degree audit)

- Patient (mobile 375px + desktop 1440px): every page/section, service filtering,
  end-to-end booking, booked slot immediately unavailable to the next visitor.
- Clinic admin: demo login, new appointment visible, status updates, service edits
  reflected on the public site, zero editing controls.
- Adversarial: SQL/XSS payloads in booking fields, past/invalid timestamps,
  simultaneous booking POSTs (exactly one winner), unauthenticated /admin, demo
  password/email mutation attempts, rate limits.
- Infrastructure: TTFB/latency, HTTPS/SSL, security headers, zero 404/500 on the
  core flows, zero console errors, structured final report.

Latest audit results are appended below on every verification run.
