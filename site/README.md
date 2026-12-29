# Bright Smiles — Next.js site (the deployed product)

This is the Vercel-deployed dental clinic product (`site/` is the Vercel root). It is a full product, not a static template: DB-backed booking with per-dentist double-booking prevention, patient inquiries with admin triage, a treatment catalog, a 5-screen admin dashboard, and a patient portal with reviews — all backed by **libSQL/Turso**.

## Environment setup

All configuration lives in environment variables (see `.env.example`). Nothing is hardcoded.

```shell
cp .env.example .env.local    # local dev defaults to file:local.db
npm install
npm run seed                  # optional: demo appointments, patient, reviews, inquiries
npm run dev                   # http://localhost:3000
npm run build                 # production build
```

| Variable | Local dev | Production (Vercel) |
| --- | --- | --- |
| `DATABASE_URL` | `file:local.db` (created automatically) | your Turso URL: `libsql://your-db-your-org.turso.io` — set in Vercel → Settings → Environment Variables |
| `DATABASE_AUTH_TOKEN` | *(unset — only needed for remote Turso)* | Turso auth token (`turso db tokens create your-db`) |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` | your final domain, e.g. `https://your-clinic.vercel.app` |
| `ADMIN_EMAIL` | default `admin@brightsmiles.example` | your real admin email |
| `ADMIN_PASSWORD` | default `demo-admin-2026` | **change before production** |
| `APP_SECRET` | any string | long random string (signs session cookies) |

The same code path serves a local `file:` database and a remote Turso database — switching is just the `DATABASE_URL` value; no code changes.

## First boot

On the first request the app creates its schema and seeds the catalog (10 services, 3 providers, clinic hours, 2027 holidays) plus the admin account from `ADMIN_EMAIL`/`ADMIN_PASSWORD`. `npm run seed` adds demo content on top (sample appointments, a demo patient `demo@brightsmiles.example` / `demo-patient-2026`, reviews, inquiries) — safe to run against the production database; it only fills gaps, never overwrites.

## Admin & portal

- `/admin/login` — clinic admin (5 screens: Today, Appointments, Inquiries, Treatments, Practice)
- `/portal` — patient portal (register/login, upcoming visits, history + reviews, profile)

Booking confirmations are capability URLs: `/bookings/{id}/confirmation?code=REFERENCE`. Patient data is never exposed by id alone.
