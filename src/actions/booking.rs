use laravel::time::today;

use crate::config::Clinic;
use laravel::db;
use laravel::prelude::*;
use laravel::time::{Timestamp, civil};

use crate::models::{Appointment, ClinicHour, HolidayClosure, PatientType, PaymentOption, Service};

/// Slot grid: appointments start every 30 minutes.
pub const SLOT_INTERVAL_MINUTES: i32 = 30;

/// Bookings must start at least this far in the future.
pub const MIN_LEAD_MINUTES: i64 = 60;

/// How far ahead patients may book.
pub const MAX_ADVANCE_DAYS: i64 = 60;

/// Error returned when another request claimed the slot first.
#[derive(Debug)]
pub struct SlotTaken;

#[derive(Debug)]
pub struct Slot {
    pub start: Timestamp,
    pub label: String,
    pub time_label: String,
}

/// Bookable start times for a service on a calendar day (clinic-local).
///
/// Candidates come from the weekday's open window, fit the service's duration,
/// respect the booking lead time, and skip closed days, holidays, and taken slots.
pub async fn available_slots(day: civil::Date, service: &Service) -> laravel::Result<Vec<Slot>> {
    let config = laravel::config();
    let clinic = config.section::<Clinic>().clone();

    if day.is_past() || day > today().plus(MAX_ADVANCE_DAYS.days()) {
        return Ok(Vec::new());
    }

    if HolidayClosure::first_where(HolidayClosure::date.eq(day))
        .await?
        .is_some()
    {
        return Ok(Vec::new());
    }

    let weekday = i16::from(day.weekday().to_sunday_zero_offset());
    let Some(hours) = ClinicHour::first_where(ClinicHour::for_weekday(weekday)).await? else {
        return Ok(Vec::new());
    };

    if hours.closed {
        return Ok(Vec::new());
    }

    let duration = i64::from(service.duration_minutes);
    let earliest: Timestamp = laravel::now().plus(MIN_LEAD_MINUTES.minutes()).timestamp();
    let taken = taken_slots(day, &clinic.timezone).await?;

    let mut slots = Vec::new();

    for minute in (hours.opens_at_minutes..hours.closes_at_minutes).step_by(SLOT_INTERVAL_MINUTES as usize) {
        if i64::from(minute) + duration > i64::from(hours.closes_at_minutes) {
            break;
        }

        let start = slot_timestamp(day, minute, &clinic.timezone)?;
        if start < earliest {
            continue;
        }

        if taken.contains(&start) {
            continue;
        }

        let local = start.in_tz(&clinic.timezone)?;

        slots.push(Slot {
            start,
            label: local.format("%A, %B %-d"),
            time_label: local.format("%-I:%M %p"),
        });
    }

    Ok(slots)
}

/// Atomically claim a slot for a patient.
///
/// The availability re-check plus insert run inside one transaction, and the
/// partial unique index on active appointments makes a concurrent double-booking
/// fail at the database level. The losing transaction gets `SlotTaken`.
pub async fn claim_slot(
    service: &Service,
    slot_start: Timestamp,
    patient: NewPatient,
) -> laravel::Result<Result<Appointment, SlotTaken>> {
    let config = laravel::config();
    let clinic = config.section::<Clinic>().clone();

    let day = slot_start.in_tz(&clinic.timezone)?.date();
    let weekday = i16::from(day.weekday().to_sunday_zero_offset());

    let Some(hours) = ClinicHour::first_where(ClinicHour::for_weekday(weekday)).await? else {
        return Ok(Err(SlotTaken));
    };

    let start_minute = minutes_of_day(&slot_start, &clinic.timezone)?;
    let inside_hours = !hours.closed
        && i64::from(start_minute) >= i64::from(hours.opens_at_minutes)
        && i64::from(start_minute) + i64::from(service.duration_minutes) <= i64::from(hours.closes_at_minutes);

    if !inside_hours {
        return Ok(Err(SlotTaken));
    }

    db::transaction(async |_tx| {
        let taken = Appointment::query()
            .filter(Appointment::at_slot(slot_start))
            .exists()
            .await?;

        if taken {
            return Ok(Err(SlotTaken));
        }

        let created = Appointment::create()
            .service(service)
            .patient_name(patient.name)
            .patient_phone(patient.phone)
            .patient_email(patient.email)
            .patient_type(patient.patient_type)
            .payment_option(patient.payment_option)
            .insurance_carrier(patient.insurance_carrier.as_deref())
            .insurance_member_id(patient.insurance_member_id.as_deref())
            .notes(patient.notes.as_deref())
            .slot_start(slot_start)
            .quietly()
            .await;

        match created {
            Ok(appointment) => Ok(Ok(appointment)),
            Err(error) if db::is_unique_violation(&error) => Ok(Err(SlotTaken)),
            Err(error) => Err(error),
        }
    })
    .await
}

fn minutes_of_day(start: &Timestamp, timezone: &str) -> laravel::Result<i32> {
    let local = start.in_tz(timezone)?;

    Ok(i32::from(local.hour()) * 60 + i32::from(local.minute()))
}

fn slot_timestamp(day: civil::Date, minute: i32, timezone: &str) -> laravel::Result<Timestamp> {
    let time = civil::Time::constant((minute / 60) as i8, (minute % 60) as i8, 0, 0);
    let local = day.to_datetime(time).in_tz(timezone)?;

    Ok(local.timestamp())
}

/// Every slot start on `day` that is held by a confirmed or completed appointment.
async fn taken_slots(day: civil::Date, timezone: &str) -> laravel::Result<Vec<Timestamp>> {
    let day_start = slot_timestamp(day, 0, timezone)?;
    let day_end = day_start.plus(1.days());

    let appointments = Appointment::query()
        .filter(Appointment::slot_start.ge(day_start) & Appointment::slot_start.lt(day_end) & Appointment::holds_slot())
        .get()
        .await?;

    Ok(appointments
        .into_iter()
        .map(|appointment| appointment.slot_start)
        .collect())
}

/// Patient contact details submitted with a booking.
pub struct NewPatient {
    pub name: String,
    pub phone: String,
    pub email: String,
    pub patient_type: PatientType,
    pub payment_option: PaymentOption,
    pub insurance_carrier: Option<String>,
    pub insurance_member_id: Option<String>,
    pub notes: Option<String>,
}
