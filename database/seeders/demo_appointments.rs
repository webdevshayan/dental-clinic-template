use laravel::db::seeder;
use laravel::model::Faker;
use laravel::time::{Dates, Timestamp, ToSpan, civil};

use crate::models::{Appointment, AppointmentStatus, Dentist, PatientType, PaymentOption, Service};

type SampleRow<'a> = (&'a Service, Option<usize>, &'a str, &'a str, PatientType, PaymentOption);

/// Sample appointments that make the admin dashboard and storefront feel alive.
#[seeder]
pub async fn demo_appointments() -> laravel::Result<()> {
    Faker::seed(4820);

    let services = Service::query().order_by(Service::sort_order).get().await?;
    let dentists = Dentist::query().order_by(Dentist::sort_order).get().await?;

    let Some(exam) = services.first() else {
        return Ok(());
    };

    let cleaning = services
        .iter()
        .find(|service| service.slug == "routine-exam-cleaning")
        .unwrap_or(exam);
    let emergency = services
        .iter()
        .find(|service| service.slug == "toothache-emergency-exam")
        .unwrap_or(exam);
    let pediatric = services
        .iter()
        .find(|service| service.slug == "pediatric-dental-visit")
        .unwrap_or(exam);

    let slots = upcoming_slots(laravel::now().date(), 6);

    let samples: [SampleRow; 6] = [
        (
            exam,
            Some(0),
            "Morgan Ellis",
            "(512) 555-0120",
            PatientType::New,
            PaymentOption::Insurance,
        ),
        (
            cleaning,
            Some(1),
            "Priya Raman",
            "(512) 555-0121",
            PatientType::Returning,
            PaymentOption::Insurance,
        ),
        (
            emergency,
            None,
            "Dale Hutchins",
            "(512) 555-0122",
            PatientType::Returning,
            PaymentOption::SelfPay,
        ),
        (
            pediatric,
            Some(2),
            "Ava Nguyen",
            "(512) 555-0123",
            PatientType::New,
            PaymentOption::Insurance,
        ),
        (
            cleaning,
            Some(0),
            "Curtis Bell",
            "(512) 555-0124",
            PatientType::Returning,
            PaymentOption::SelfPay,
        ),
        (
            exam,
            Some(1),
            "Sofia Marino",
            "(512) 555-0125",
            PatientType::New,
            PaymentOption::Insurance,
        ),
    ];

    for ((service, dentist_index, patient, phone, patient_type, payment), slot) in samples.into_iter().zip(slots) {
        let mut create = Appointment::create()
            .service(service)
            .patient_name(patient)
            .patient_phone(phone)
            .patient_email(format!(
                "{}@example.com",
                patient.split(' ').next().unwrap_or("patient").to_lowercase()
            ))
            .patient_type(patient_type)
            .payment_option(payment)
            .insurance_carrier(match payment {
                PaymentOption::Insurance => Some("Delta Dental"),
                PaymentOption::SelfPay => None,
            })
            .slot_start(slot);

        if let Some(dentist) = dentist_index.and_then(|index| dentists.get(index)) {
            create = create.dentist(dentist);
        }

        create.quietly().await?;
    }

    // A little history so "Completed" and "No-show" statuses appear in the admin.
    let nine_days_ago = laravel::now().minus(9_i64.days()).date();

    let mut history = Appointment::create()
        .service(cleaning)
        .patient_name("Harold Finch")
        .patient_phone("(512) 555-0171")
        .patient_email("harold@example.com")
        .patient_type(PatientType::Returning)
        .payment_option(PaymentOption::SelfPay)
        .slot_start(slot_at(nine_days_ago, 9)?)
        .status(AppointmentStatus::Completed);

    if let Some(dentist) = dentists.first() {
        history = history.dentist(dentist);
    }

    history.quietly().await?;

    let mut no_show = Appointment::create()
        .service(emergency)
        .patient_name("Renee Watts")
        .patient_phone("(512) 555-0182")
        .patient_email("renee@example.com")
        .patient_type(PatientType::New)
        .payment_option(PaymentOption::Insurance)
        .insurance_carrier(Some("Cigna"))
        .slot_start(slot_at(nine_days_ago, 10)?)
        .status(AppointmentStatus::NoShow);

    if let Some(dentist) = dentists.get(1) {
        no_show = no_show.dentist(dentist);
    }

    no_show.quietly().await?;

    Ok(())
}

/// A UTC timestamp at `hour`:00 on `day`.
fn slot_at(day: civil::Date, hour: i32) -> laravel::Result<Timestamp> {
    let time = civil::Time::constant(hour as i8, 0, 0, 0);
    let zoned = day.to_datetime(time).in_tz("UTC")?;

    Ok(zoned.timestamp())
}

/// The next `count` working-day hourly slots (09:00–16:00 UTC, Monday–Saturday).
fn upcoming_slots(from: civil::Date, count: usize) -> Vec<Timestamp> {
    let mut slots = Vec::with_capacity(count);
    let mut day = from;

    while slots.len() < count {
        if day.weekday().to_monday_zero_offset() < 6 {
            for hour in [9, 10, 11, 13, 14, 15, 16] {
                if slots.len() == count {
                    break;
                }

                if let Ok(slot) = slot_at(day, hour) {
                    slots.push(slot);
                }
            }
        }

        day = day.checked_add(1.days()).expect("valid next day");
    }

    slots
}
