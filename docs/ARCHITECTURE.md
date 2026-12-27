# Architecture — Bright Smiles Family Dentistry Template

A US family & general dental clinic booking + practice-admin template built on
Laravel Rust (beta, `laravel-rust` 0.7) with Inertia + React + TypeScript + Tailwind
and PostgreSQL.

## Editing mode: OFF

This is a demo template, not a website builder. There is deliberately:

- no CMS page builder, no custom HTML/CSS/theme editor,
- no layout drag-and-drop, no block editor,
- no destructive account/password/email changes in demo mode (see ADMIN_LOCKS.md).

## Layers

| Layer | Where | Responsibility |
| --- | --- | --- |
| Routing | `src/routes/web.rs`, `src/routes/api.rs` | Public storefront, booking API, `/admin` (authenticated), machine-readable assets |
| Handlers | `src/http/handlers/` | Thin, resource-oriented CRUD + sub-resource handlers (e.g. `appointment_statuses`, `appointment_reschedules`) |
| Domain actions | `src/actions/` | Reusable multi-step operations (booking engine, demo reset) |
| Models | `src/models/` | `Service`, `Dentist`, `Appointment`, `ClinicHour`, `HolidayClosure`, `User`, `DemoState` + policies + factories in the same file |
| Migrations | `database/migrations/` | Forward-only typed schema |
| Seeders | `database/seeders/` | Realistic US dental clinic demo data |
| Inertia pages | `resources/js/pages/` | Storefront + booking funnel + admin dashboard |
| Scheduling | `src/console/mod.rs` | Hourly demo reset via the framework scheduler |
| Docs | `docs/` | Architecture, schema, locks, deployment & verification |

## Booking engine (double-booking prevention)

`src/actions/booking.rs` owns slot math and slot claiming:

1. **Availability** is computed from `clinic_hours` minus `holiday_closures` minus
   already-booked slots, in service-duration increments.
2. **Claiming** happens inside `db::transaction`:
   - re-check the slot inside the transaction,
   - insert the appointment,
   - a **partial unique index** (`appointments_active_slot_unique` on
     `slot_start WHERE status IN ('confirmed','completed')`) makes a concurrent
     double-booking physically impossible,
   - the losing transaction gets a unique-violation error which is translated to a
     friendly validation error via `db::is_unique_violation`.

On SQLite the same design is safe because the framework takes the write lock at
transaction start; on PostgreSQL the partial unique index is the hard guarantee.

## Demo mode

`DEMO_MODE=true` (`.env`) enables the demo bar, blocks account mutation, and
activates the hourly reset. `DemoState.last_reset_at` records the last reset; the
scheduler runs `actions::demo_reset::reset_demo_data` hourly (see
DEPLOYMENT_AND_VERIFICATION.md). The reset rebuilds appointments and re-runs the
idempotent upsert seeders inside **one transaction**, so visitors never see a
half-reset clinic; while `DEMO_MODE` is off the scheduled call is a no-op.

## Hardening

- Rate limits (`Throttle` middleware, per client): `POST /bookings` and
  `POST /api/bookings` 10/min, `POST /admin/login` and `POST /demo/login` 10/min,
  `GET /api/services/{service}/availability` 120/min. Over-limit requests get
  `429` with `Retry-After` and `X-RateLimit-*` headers.
- `hardened_headers` middleware (global) adds `Content-Security-Policy`
  (`default-src 'self'`, `frame-ancestors 'self'`, no remote origins),
  `Referrer-Policy: strict-origin-when-cross-origin`, and
  `Permissions-Policy: camera=(), microphone=(), geolocation=()` on top of the
  framework's global `X-Frame-Options: SAMEORIGIN` and
  `X-Content-Type-Options: nosniff`.

## SEO / AEO / GEO / AIO / SXO

Five-layer search architecture implemented server-side (crawlers never need JS):

- **SEO**: semantic HTML, per-page titles/descriptions/canonicals via `laravel::head`,
  sitemap.xml, robots.txt, breadcrumbs, internal linking, one H1 per page.
- **AEO**: question-first headings, `AnswerBlock` components (40–60 word direct
  answers), FAQ sections with `FAQPage` JSON-LD, `HowTo` steps for procedures.
- **GEO**: `llms.txt`, stable facts block, visible `updatedAt` freshness badges,
  source citations, entity-consistent brand facts.
- **AIO**: unified JSON-LD (`Dentist`/`MedicalClinic`, `WebSite`, `BreadcrumbList`,
  `FAQPage`), descriptive alt text, machine-readable tables/lists.
- **SXO**: sticky mobile booking bar, 3-step funnel with progress indicator, trust
  modules (insurance badges, guarantees, contact), WCAG-minded contrast/focus,
  booking conversion events.

Analytics events (`cta_click`, `booking_step_start`, `booking_step_complete`,
`form_start`, `form_submit`, `booking_conversion`, `ai_referral`) are emitted through
`resources/js/lib/analytics.ts` and POSTed to `/api/events` so both client and
server-side reporting can consume them.
