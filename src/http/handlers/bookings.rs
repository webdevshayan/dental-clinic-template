use laravel::prelude::*;
use laravel::time::{civil, today};
use laravel::validation::invalid;
use serde::Serialize;

use crate::actions::booking;
use crate::models::Appointment;
use crate::models::{PatientType, PaymentOption, Service};
use crate::rules::UsPhone;

#[laravel::input]
#[validate(anyone)]
pub struct NewBooking {
    #[validate(required, exists(Service::id))]
    pub service_id: i64,

    /// ISO 8601 timestamp for the slot start, in UTC.
    #[validate(required, max_length(40))]
    pub slot_start: String,

    #[validate(required, max_length(255), not_regex(r"(?i)<[^>]*>"))]
    pub patient_name: String,

    #[validate(required, UsPhone, max_length(40))]
    pub patient_phone: String,

    #[validate(required, email, max_length(255))]
    pub patient_email: String,

    #[validate(one_of([PatientType::New, PatientType::Returning]))]
    pub patient_type: PatientType,

    #[validate(one_of([PaymentOption::Insurance, PaymentOption::SelfPay]))]
    pub payment_option: PaymentOption,

    #[validate(max_length(100))]
    pub insurance_carrier: Option<String>,

    #[validate(max_length(60))]
    pub insurance_member_id: Option<String>,

    #[validate(max_length(1_000), not_regex(r"(?i)<[^>]*>"))]
    pub notes: Option<String>,
}

#[derive(Serialize)]
pub struct BookingView {
    pub id: i64,
    pub service: String,
    pub service_slug: String,
    pub patient_name: String,
    pub patient_email: String,
    pub slot_start: String,
    pub slot_label: String,
    pub slot_time: String,
    pub duration_minutes: i32,
    pub price_cents: i64,
    pub status: String,
    pub patient_type: String,
    pub payment_option: String,
}

pub async fn store(Valid(form): Valid<NewBooking>) -> laravel::Result<(StatusCode, Json<BookingView>)> {
    let Some(service) = Service::find(form.service_id).await? else {
        invalid!(service_id => "The selected service is invalid.");
    };

    if !service.active {
        invalid!(service_id => "This service is not currently offered.");
    }

    let Ok(slot_start) = form.slot_start.parse::<laravel::time::Timestamp>() else {
        invalid!(slot_start => "The selected time is invalid.");
    };

    let earliest: laravel::time::Timestamp = laravel::now().plus(booking::MIN_LEAD_MINUTES.minutes()).timestamp();
    let latest = today()
        .plus(booking::MAX_ADVANCE_DAYS.days())
        .to_datetime(civil::Time::constant(23, 59, 59, 0))
        .in_tz("UTC")?
        .timestamp();

    if slot_start.is_past() || slot_start < earliest {
        invalid!(slot_start => "The selected time is in the past. Please pick an upcoming slot.");
    }

    if slot_start > latest {
        invalid!(slot_start => "The selected time is too far ahead. Bookings open 60 days out.");
    }

    let patient = booking::NewPatient {
        name: form.patient_name,
        phone: form.patient_phone,
        email: form.patient_email,
        patient_type: form.patient_type,
        payment_option: form.payment_option,
        insurance_carrier: form.insurance_carrier,
        insurance_member_id: form.insurance_member_id,
        notes: form.notes,
    };

    let appointment = match booking::claim_slot(&service, slot_start, patient).await? {
        Ok(appointment) => appointment,
        Err(_) => {
            invalid!(slot_start => "That time was just booked. Please choose another slot.");
        }
    };

    Ok((StatusCode::CREATED, Json(view(&appointment, &service))))
}

pub fn view(appointment: &Appointment, service: &Service) -> BookingView {
    BookingView {
        id: appointment.id,
        service: service.name.clone(),
        service_slug: service.slug.clone(),
        patient_name: appointment.patient_name.clone(),
        patient_email: appointment.patient_email.clone(),
        slot_start: appointment.slot_start.to_string(),
        slot_label: slot_label(appointment),
        slot_time: slot_time(appointment),
        duration_minutes: service.duration_minutes,
        price_cents: service.price_cents,
        status: serde_variant(&appointment.status),
        patient_type: serde_variant(&appointment.patient_type),
        payment_option: serde_variant(&appointment.payment_option),
    }
}

fn serde_variant<T: serde::Serialize>(value: &T) -> String {
    serde_json::to_value(value)
        .ok()
        .and_then(|value| value.as_str().map(String::from))
        .unwrap_or_default()
}

fn slot_label(appointment: &Appointment) -> String {
    let config = laravel::config();
    let clinic = config.section::<crate::config::Clinic>().clone();

    appointment
        .slot_start
        .in_tz(&clinic.timezone)
        .map(|local| local.format("%A, %B %-d"))
        .unwrap_or_else(|_| appointment.slot_start.to_string())
}

fn slot_time(appointment: &Appointment) -> String {
    let config = laravel::config();
    let clinic = config.section::<crate::config::Clinic>().clone();

    appointment
        .slot_start
        .in_tz(&clinic.timezone)
        .map(|local| local.format("%-I:%M %p"))
        .unwrap_or_else(|_| appointment.slot_start.to_string())
}
