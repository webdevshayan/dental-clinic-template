use laravel::inertia::{self, Page, props};
use laravel::model::update;
use laravel::prelude::*;
use laravel::routing::Params;
use serde::{Deserialize, Serialize};
use serde_json::json;

use crate::actions::reminders;
use crate::config::Clinic;
use crate::models::{Appointment, AppointmentStatus, Role, Service, User};

/// The path parameters a reminder link carries: which appointment, and the
/// signature authorizing the action.
#[derive(Deserialize)]
pub struct ReminderLink {
    pub appointment: i64,
    pub token: String,
}

/// What the patient did, or why the link did nothing.
#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Outcome {
    Confirmed,
    Cancelled,
    AlreadyCancelled,
    AlreadyPast,
}

#[derive(Serialize)]
pub struct ResultView {
    pub outcome: Outcome,
    pub service: String,
    pub patient_name: String,
    pub slot_label: String,
    pub slot_time: String,
}

/// A patient tapped "Confirm" in their reminder text.
///
/// Confirming is a no-op on a healthy appointment — it is already `Confirmed` —
/// but the page tells the patient where they stand, including when the visit is
/// already cancelled or over.
pub async fn confirm(Params(link): Params<ReminderLink>) -> laravel::Result<Page> {
    let appointment = load_link(&link).await?;

    let outcome = if appointment.status == AppointmentStatus::Cancelled {
        Outcome::AlreadyCancelled
    } else if !appointment.slot_start.is_future() {
        Outcome::AlreadyPast
    } else {
        Outcome::Confirmed
    };

    result_page(&appointment, outcome).await
}

/// A patient tapped "Cancel" in their reminder text.
///
/// A confirmed upcoming appointment becomes `Cancelled`, which frees its slot for
/// rebooking through the partial unique index; cancelling is idempotent.
pub async fn cancel(Params(link): Params<ReminderLink>) -> laravel::Result<Page> {
    let mut appointment = load_link(&link).await?;

    let outcome = if appointment.status == AppointmentStatus::Cancelled {
        Outcome::AlreadyCancelled
    } else if !appointment.slot_start.is_future() {
        Outcome::AlreadyPast
    } else {
        laravel::db::transaction(async |_tx| {
            update!(appointment {
                status: AppointmentStatus::Cancelled
            })
            .await?;
            Ok(())
        })
        .await?;

        Outcome::Cancelled
    };

    result_page(&appointment, outcome).await
}

/// Admin trigger for the reminder dispatch: authenticated staff only.
///
/// Runs one dispatch batch and reports how many reminders it sent, so a cron job
/// (see docs/REMINDERS.md) can wake the no-show guard on a schedule.
pub async fn dispatch(user: Authenticated<User>) -> laravel::Result<Json<serde_json::Value>> {
    laravel::abort_unless(matches!(user.role, Role::Owner | Role::Staff), 403)?;

    let report = reminders::dispatch().await?;

    Ok(Json(json!({
        "due": report.due,
        "sent": report.sent,
        "failed": report.failed,
    })))
}

/// The appointment a link names, after its signature checks out. An unknown
/// appointment or a forged token gets no information about the clinic.
async fn load_link(link: &ReminderLink) -> laravel::Result<Appointment> {
    let Some(appointment) = Appointment::find(link.appointment).await? else {
        return Err(laravel::abort(404));
    };

    laravel::abort_unless(reminders::valid_token(appointment.id, &link.token), 403)?;

    Ok(appointment)
}

async fn result_page(appointment: &Appointment, outcome: Outcome) -> laravel::Result<Page> {
    let service = Service::find(appointment.service_id)
        .await?
        .ok_or_else(|| laravel::abort(404))?;

    Ok(inertia::render(
        "Reminders/Result",
        props! {
            result => ResultView {
                outcome,
                service: service.name,
                patient_name: appointment.patient_name.clone(),
                slot_label: slot_label(appointment),
                slot_time: slot_time(appointment),
            },
        },
    ))
}

fn slot_label(appointment: &Appointment) -> String {
    let clinic = laravel::config().section::<Clinic>().clone();

    appointment
        .slot_start
        .in_tz(&clinic.timezone)
        .map(|local| local.format("%A, %B %-d"))
        .unwrap_or_else(|_| appointment.slot_start.to_string())
}

fn slot_time(appointment: &Appointment) -> String {
    let clinic = laravel::config().section::<Clinic>().clone();

    appointment
        .slot_start
        .in_tz(&clinic.timezone)
        .map(|local| local.format("%-I:%M %p"))
        .unwrap_or_else(|_| appointment.slot_start.to_string())
}
