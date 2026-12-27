use hmac::{Hmac, KeyInit, Mac};
use laravel::db;
use laravel::model::update;
use laravel::prelude::*;
use laravel::time::ToSpan;
use serde::Serialize;
use sha2::Sha256;

use crate::config::Reminders;
use crate::http::handlers::reminders;
use crate::models::{Appointment, AppointmentStatus, Service};
use crate::sms;

/// One dispatch run reminders at most this many appointments, so a huge backlog
/// drains across runs instead of flooding the provider in one call.
pub const REMINDER_BATCH: u64 = 100;

/// How many reminders a dispatch run sent, plus what it refused to.
#[derive(Debug, Serialize)]
pub struct DispatchReport {
    pub due: usize,
    pub sent: usize,
    pub failed: usize,
}

/// Remind every confirmed appointment that starts inside the reminder window.
///
/// The window runs from now until `REMINDER_HOURS` ahead. Each appointment gets at
/// most one text: once its SMS is sent, `reminder_sent_at` is stamped inside a
/// transaction, so re-running the dispatch sends nothing. Failed sends are not
/// stamped, so the next run retries them.
pub async fn dispatch() -> laravel::Result<DispatchReport> {
    let config = laravel::config();
    let clinic = config.section::<crate::config::Clinic>().clone();
    let reminders = config.section::<Reminders>().clone();

    let now = laravel::now().timestamp();
    let window_end = now.plus(reminders.hours.hours());

    let due = Appointment::query()
        .filter(Appointment::awaiting_reminder(now, window_end))
        .order_by(Appointment::slot_start)
        .limit(REMINDER_BATCH)
        .get()
        .await?;

    let total = due.len();
    let service_ids: Vec<i64> = due.iter().map(|appointment| appointment.service_id).collect();
    let services = Service::query().filter(Service::id.is_in(&service_ids)).get().await?;
    let sender = sms::sender();

    let mut sent = 0;
    let mut failed = 0;

    for appointment in due {
        let service_name = services
            .iter()
            .find(|service| service.id == appointment.service_id)
            .map(|service| service.name.as_str())
            .unwrap_or("dental");

        let message = reminder_message(&appointment, service_name, &clinic.timezone);

        match message {
            Ok(message) => match sender.send(&appointment.patient_phone, &message).await {
                Ok(()) => {
                    let mut appointment = appointment;
                    db::transaction(async |_tx| {
                        update!(appointment {
                            reminder_sent_at: Some(laravel::now().timestamp())
                        })
                        .await?;
                        Ok(())
                    })
                    .await?;
                    sent += 1;
                }
                Err(error) => {
                    tracing::warn!(appointment = appointment.id, error = %error, "reminder SMS failed");
                    failed += 1;
                }
            },
            Err(error) => {
                tracing::warn!(appointment = appointment.id, error = %error, "reminder SMS build failed");
                failed += 1;
            }
        }
    }

    Ok(DispatchReport {
        due: total,
        sent,
        failed,
    })
}

/// The reminder text a patient receives: what, when (clinic-local), and two
/// signed links to confirm or cancel.
fn reminder_message(appointment: &Appointment, service_name: &str, timezone: &str) -> laravel::Result<String> {
    let clinic_name = laravel::config().app.name.clone();

    let local = appointment
        .slot_start
        .in_tz(timezone)
        .map(|local| local.format("%A, %B %-d at %-I:%M %p"))
        .unwrap_or_else(|_| appointment.slot_start.to_string());

    let token = token_for(appointment.id);
    let confirm = laravel::url::route(reminders::confirm, (appointment.id, &token))?;
    let cancel = laravel::url::route(reminders::cancel, (appointment.id, &token))?;

    Ok(format!(
        "{clinic_name}: {service_name} for {} on {local}. Confirm: {confirm} Cancel: {cancel}",
        first_name(&appointment.patient_name),
    ))
}

/// The HMAC-SHA256 signature that authorizes the links for one appointment.
pub fn token_for(appointment_id: i64) -> String {
    let mut mac = Hmac::<Sha256>::new_from_slice(signing_key().as_bytes()).expect("HMAC accepts keys of any length");
    mac.update(appointment_id.to_string().as_bytes());
    hex::encode(mac.finalize().into_bytes())
}

/// Whether `token` is the valid signature for `appointment_id`, compared in constant time.
pub fn valid_token(appointment_id: i64, token: &str) -> bool {
    let signature = match hex::decode(token) {
        Ok(signature) => signature,
        Err(_) => return false,
    };

    let mut mac = Hmac::<Sha256>::new_from_slice(signing_key().as_bytes()).expect("HMAC accepts keys of any length");
    mac.update(appointment_id.to_string().as_bytes());
    mac.verify_slice(&signature).is_ok()
}

/// Whether a patient link can still change an appointment: confirmed and upcoming.
pub fn is_actionable(appointment: &Appointment) -> bool {
    appointment.status == AppointmentStatus::Confirmed && appointment.slot_start.is_future()
}

fn signing_key() -> String {
    laravel::config().section::<Reminders>().clone().signing_key
}

fn first_name(patient_name: &str) -> &str {
    patient_name.split(' ').next().unwrap_or(patient_name)
}
