use laravel::prelude::*;
use laravel::time::Timestamp;
use laravel::validation::invalid;

use crate::models::{AdminPolicy, Appointment, Service, User};

#[laravel::input]
#[validate(authorize(AdminPolicy::manage_appointments))]
pub struct Reschedule {
    /// ISO 8601 timestamp (UTC) for the new slot start.
    #[validate(required, max_length(40))]
    pub slot_start: String,
}

/// POST /admin/appointments/{appointment}/reschedules
///
/// The UPDATE moves the row in one statement: its own old slot is vacated and
/// the new slot is claimed atomically. A conflict with another active
/// appointment surfaces as a unique violation and becomes a friendly error.
pub async fn store(
    user: Authenticated<User>,
    mut appointment: Appointment,
    Valid(input): Valid<Reschedule>,
) -> laravel::Result<Redirect> {
    user.authorize(AdminPolicy::manage_appointments, ()).await?;

    let Ok(slot_start) = input.slot_start.parse::<Timestamp>() else {
        invalid!(slot_start => "The new time is invalid. Pick a slot from the calendar.");
    };

    if slot_start.is_past() {
        invalid!(slot_start => "The new time is in the past.");
    }

    Service::find_or_fail(appointment.service_id).await?;

    let moved = appointment.update().slot_start(slot_start).await;

    match moved {
        Ok(_) => Ok(Redirect::back()),
        Err(error) if laravel::db::is_unique_violation(&error) => {
            invalid!(slot_start => "That time is already booked. Pick another slot.");
        }
        Err(error) => Err(error.into()),
    }
}
