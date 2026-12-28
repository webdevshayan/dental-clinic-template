# No-Show Guard — Appointment Reminders

Confirmed appointments get one text message before their visit, with two signed
links the patient can tap to confirm or cancel. The goal is fewer no-shows: a
patient who confirms shows up, and a patient who cancels frees the slot for
someone else.

## How it works

`src/actions/reminders.rs` owns the dispatch. One run:

1. Selects confirmed appointments that start inside the reminder window (from now
   until `REMINDER_HOURS` ahead, default 24) and have no `reminder_sent_at` yet,
   oldest first, at most `REMINDER_BATCH` (100) per run.
2. Sends each appointment one text through the configured SMS sender: what,
   when in the clinic's time zone, and a confirm + cancel link.
3. Stamps `reminder_sent_at` inside a transaction after a successful send, so a
   re-run sends nothing. Failed sends are not stamped, so the next run retries.

The patient links are `GET /reminders/{appointment}/{token}/confirm` and
`GET /reminders/{appointment}/{token}/cancel`. The token is the HMAC-SHA256
signature of the appointment id under `REMINDER_SIGNING_KEY` (hex, checked in
constant time), so only links the app itself produced work. Confirming never
changes state (a bookable appointment is already `confirmed`); cancelling sets
the existing `cancelled` status, which frees the slot through the partial unique
index. Both render `resources/js/pages/Reminders/Result.tsx` and tell the
patient where they stand, including "already cancelled" and "visit already over".

## SMS drivers

`src/sms.rs` hides the provider behind one trait (`SmsSender`):

- `TwilioSender` — active only when `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`,
  and `TWILIO_FROM_NUMBER` are all set. Posts form-encoded `From`/`To`/`Body` to
  Twilio's `POST /v2/Accounts/{sid}/Messages.json` with basic auth.
- `LogSmsSender` — the default. Logs each message and records it, so tests
  assert on real sends with no secrets and no provider account.

## Triggering a dispatch

`POST /api/reminders/dispatch` runs one batch and returns the counts:

```json
{ "due": 3, "sent": 2, "failed": 1 }
```

The route is protected by the framework's `Authenticate` middleware and then
checks the user's role (`owner` or `staff`), so a guest gets `401` and a signed-in
non-staff account gets `403`.

### Cron wiring

The app is a persistent server, so any scheduler that can call an authenticated
endpoint works. Two options:

1. **Crontab on the host.** Sign in a staff account (the demo admin works) and
   keep its session cookie, then POST the endpoint every 30 minutes. For example,
   log in once and store the cookie jar, then:

   ```
   */30 * * * * curl -s -b /srv/dental/cookies.txt -X POST \
       -H "Accept: application/json" https://your-clinic.example/api/reminders/dispatch
   ```

2. **Inside the app.** The scheduler (`src/console/mod.rs`) can run the dispatch
   directly, e.g. `schedule.command(...)` or a scheduled closure calling
   `crate::actions::reminders::dispatch()`, with `schedule:work` running as a
   service. This avoids shipping credentials to cron.

Both paths are idempotent: runs can overlap safely because a reminded
appointment is stamped before the next run can pick it up.

## Configuration

| Variable | Default | Meaning |
| --- | --- | --- |
| `REMINDER_HOURS` | `24` | How far ahead a visit must start to be reminded |
| `REMINDER_SIGNING_KEY` | dev-only placeholder | HMAC key for confirm/cancel links; set a real secret in production |
| `TWILIO_ACCOUNT_SID` | unset | Twilio account SID |
| `TWILIO_AUTH_TOKEN` | unset | Twilio auth token |
| `TWILIO_FROM_NUMBER` | unset | Twilio sender number or messaging service |

The `appointments` table gains one nullable column: `reminder_sent_at`
(timestamptz), added by the forward-only migration
`2026_12_28_101000_add_reminder_sent_at_to_appointments_table`.

## Tests

`tests/reminders.rs` covers dispatch (exactly one text per due appointment, no
resends, cancelled/past/out-of-window skipped), the admin endpoint's
authentication and counts, and the patient links (valid confirm, valid cancel
freeing the slot, forged tokens rejected, links for a cancelled visit change
nothing). Tests use the logging driver's records, so no SMS secrets are needed.
