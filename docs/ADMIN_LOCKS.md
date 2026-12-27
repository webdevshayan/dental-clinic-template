# Admin Locks — Editing Mode OFF

The `/admin` dashboard gives the clinic owner full operational control over the
practice — and deliberately zero control over the application itself.

## What the admin CAN do

- Manage **dental services**: create, edit name/description/price/duration/category,
  toggle `active`.
- Manage **appointments**: view, confirm, complete, mark no-show, cancel, reschedule.
- Manage **patient leads** (appointment inquiries) — the appointments list serves as
  the lead pipeline.
- Manage **dentists/providers**: create, edit bio/credentials/specialties, toggle active.
- Manage **clinic hours**: per-weekday open/close minutes, mark a weekday closed.
- Manage **holiday closures**: add/remove dated closures.

## What is locked (by design)

| Lock | Enforcement |
| --- | --- |
| No CMS page builder | No such feature exists; pages are compiled Inertia components |
| No custom HTML/CSS/theme editor | No upload/import endpoints for markup or styles |
| No layout drag-and-drop | Static, accessible admin layout |
| No password change in demo mode | `POST /api/account/password` → 403 `Demo mode is read-only for accounts.` |
| No email change in demo mode | `POST /api/account/email` → 403 (same) |
| No user/role management UI | No routes exist for creating/deleting users |
| No destructive service deletion | Services are toggled `active`/inactive, never deleted (FK history preserved) |

The account-mutation endpoints are implemented **solely to be refused**: a handler
returns `403` when `DEMO_MODE` is enabled. This keeps the lock testable
(`tests/admin.rs`) and makes the boundary explicit rather than implied by
absence.

## Authorization model

- Roles: `owner` (full access) and `staff` (every admin ability denied with 403).
  `AdminPolicy` gates each ability; `Authenticate` middleware protects the `/admin`
  subtree and handlers re-check the policy per action.
- Every admin action re-checks the policy server-side; the frontend never grants
  authority.
- Guests hitting `/admin` are redirected to `/admin/login` (web) or get `401` (JSON).

## Demo credentials

Seeded intentionally for the demo bar (documented, not secret):

- Email: `admin@brightsmiles.example`
- Password: `demo-admin-2026`

The demo bar exposes a one-click "Login as Clinic Admin" button that POSTs these
credentials. In demo mode these credentials cannot be changed.
