# Dental Clinic Template

US family & general dental clinic booking + practice admin template.

**Two stacks live here:**

1. **`site/` — the Next.js 16 product (the deployed app).** libSQL/Turso-backed (`@libsql/client`, `DATABASE_URL` accepts `file:local.db` locally or a `libsql://…` Turso URL in production unchanged): DB-backed booking with per-dentist double-booking prevention, patient inquiries with admin triage, treatment catalog, 5-screen admin dashboard, patient portal with reviews. See [site/README.md](site/README.md) for env setup and `npm run seed` for demo data.
2. **Root — the Rust template engine** (Laravel Rust — Axum/Tokio, Inertia + React + TypeScript + Tailwind, PostgreSQL) that the Next.js mirror was derived from. One Rust binary owns every request; no separate API server, no static-file host.

A patient picks a service, sees real-time availability, and books in three steps. Two patients submitting the same slot at the same moment cannot both win: the slot claim re-checks and inserts inside one transaction, and a partial unique index makes double-booking impossible at the database level.

## Storefront

- Home: hero with Book/Emergency CTAs, hours card, insurance badges, service catalog with real prices, provider bios, FAQ, trust signals
- `/services` index with a price/duration table; `/services/{slug}` pages with direct-answer blocks, step-by-step expectations, breadcrumbs
- `/book`: 3-step funnel — service + patient type → date + real-time slots → details + confirm — with a progress indicator and friendly slot-taken recovery
- `/faq`, `/about`, `/insurance`, `/contact`, plus a mobile sticky booking bar
- Demo bar with one-click admin login, gated on the `DEMO_MODE` flag

## Booking engine

- Availability on a 30-minute slot grid in the clinic's time zone — clinic hours, holidays, closed days and lead time all applied
- `claim_slot` re-checks and inserts inside a single transaction; a unique violation is translated into a friendly "slot taken" error
- Declarative `#[laravel::input]` validation: email, US-phone custom rule, enum one_of fields, XSS-pattern guards, past/horizon checks

## Admin

The `/admin` dashboard gives the clinic owner full operational control over the practice — and deliberately zero control over the application itself:

- Services: create, edit name/description/price/duration/category, toggle active
- Appointments: view, confirm, complete, mark no-show, cancel, reschedule — the list doubles as the patient-lead pipeline
- Providers: create, edit bio/credentials/specialties, toggle active
- Clinic hours: per-weekday open/close times, mark a weekday closed
- Holiday closures: add/remove dated closures

Locked by design: no CMS page builder, no custom HTML/CSS/theme editor, no layout drag-and-drop, no user/role management UI, no destructive service deletion (services are toggled inactive, never deleted), and account email/password changes return `403` in demo mode. See [docs/ADMIN_LOCKS.md](docs/ADMIN_LOCKS.md).

## SEO / AEO / GEO / AIO / SXO

- Per-page titles, descriptions and canonicals via `laravel::head`, with a title template and og/twitter defaults
- JSON-LD `@graph`: Dentist (LocalBusiness) with address, geo and hours; WebSite; FAQPage; BreadcrumbList; MedicalProcedure on service pages
- `/sitemap.xml`, `/robots.txt` (AI crawlers allowed with attribution), `/llms.txt` with prices, hours and citation policy, `/services.json` machine-readable catalog
- Analytics events (cta_click, booking steps, form, conversion, ai_referral) via dataLayer plus a `/api/events` beacon
- Server-rendered everywhere; no client-only content

## Schema & seeders

7 forward-only migrations: services, dentists, clinic_hours, holiday_closures, appointments (partial unique index), users.role, demo_states. Typed models with enum columns, scopes and file-colocated factories. Seeders ship a 10-service US catalog with AEO answer summaries, 3 providers, clinic hours, 2027 holiday closures, a demo owner account and sample appointment history.

## Tests

32 feature tests drive the real router:

- Schema round-trips, factory states, idempotent seeding
- Open-day slots, closed days and holidays, out-of-hours refusals
- End-to-end booking through the funnel, immediate slot unavailability
- 5-way concurrent booking race — exactly one winner
- Past/invalid/far-future slots, hostile payloads, inactive and unknown services, insurance recording
- Structured-data presence, sitemap/robots/llms content, machine catalog, friendly validation errors, content pages

## CI

GitHub Actions on every push: `cargo fmt --check`, `clippy -D warnings`, `cargo test` against a Postgres service container, frontend typecheck/lint/build.

## Run locally

```shell
cp .env.example .env        # point DATABASE_URL at a local Postgres
npm install
cargo run --release         # http://localhost:8000
```

```shell
cargo test                  # requires a Postgres DATABASE_URL
```

## Docs

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- [docs/DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md)
- [docs/ADMIN_LOCKS.md](docs/ADMIN_LOCKS.md)
- [docs/DEPLOYMENT_AND_VERIFICATION.md](docs/DEPLOYMENT_AND_VERIFICATION.md)
