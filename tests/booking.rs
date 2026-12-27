use laravel::model::update;
use laravel::testing::prelude::*;
use laravel::time::{Timestamp, ToSpan, civil, today};

use app::actions::booking;
use app::models::{Appointment, ClinicHour, HolidayClosure, PatientType, PaymentOption, Service};

fn booking_payload(service_id: i64, slot: &str) -> serde_json::Value {
    json!({
        "service_id": service_id,
        "slot_start": slot,
        "patient_name": "Jordan Rivers",
        "patient_phone": "(512) 555-0134",
        "patient_email": "jordan@example.com",
        "patient_type": "new",
        "payment_option": "self_pay",
    })
}

/// The first clinic-open calendar day at least 2 days out (seeders close Sundays).
fn next_open_day(offset_days: i64) -> civil::Date {
    let mut day = today().plus(offset_days.days());

    while day.weekday().to_sunday_zero_offset() == 0 {
        day = day.plus(1.days());
    }

    day
}

async fn seed_calendar(_app: &Application) -> laravel::Result<Service> {
    for weekday in 0..7i16 {
        ClinicHour::factory()
            .on(weekday)
            .open_at(8 * 60, 17 * 60)
            .create()
            .await?;
    }

    Service::factory()
        .state(|service, _| service.duration_minutes(60).price_cents(12_000))
        .create()
        .await
}

fn slot_at(day: civil::Date, hour: i32) -> laravel::Result<Timestamp> {
    let zoned = day
        .to_datetime(civil::Time::constant(hour as i8, 0, 0, 0))
        .in_tz("America/Chicago")?;

    Ok(zoned.timestamp())
}

#[laravel::test]
async fn availability_lists_open_slots_for_a_service(app: Application) -> laravel::Result<()> {
    let service = seed_calendar(&app).await?;
    let day = next_open_day(2);

    app.get(format!("/api/services/{}/availability?date={day}", service.id))
        .await
        .assert_ok()
        .assert_json(json!({
            "date": day.to_string(),
            "service_slug": service.slug,
            "duration_minutes": 60,
        }))
        .assert_json_path_where("slots.0.time", |time: String| !time.is_empty());

    let slots = booking::available_slots(day, &service).await?;

    assert!(
        slots.len() >= 8,
        "an 8-hour open day at 30-minute grid with 60-minute services should list 14+ slots, got {}",
        slots.len()
    );

    Ok(())
}

#[laravel::test]
async fn availability_is_empty_on_closed_days_and_holidays(app: Application) -> laravel::Result<()> {
    let service = seed_calendar(&app).await?;

    // Mark Sunday closed (seed_calendar opens every weekday).
    let mut sunday_hours = ClinicHour::first_where(ClinicHour::for_weekday(0))
        .await?
        .expect("sunday hours seeded");
    update!(sunday_hours { closed: true }).await?;

    // Find the next Sunday within the booking horizon.
    let mut sunday_day = today().plus(2.days());

    while sunday_day.weekday().to_sunday_zero_offset() != 0 {
        sunday_day = sunday_day.plus(1.days());
    }

    assert!(booking::available_slots(sunday_day, &service).await?.is_empty());

    HolidayClosure::factory()
        .on(next_open_day(3), "Test Holiday")
        .create()
        .await?;

    assert!(
        booking::available_slots(next_open_day(3), &service).await?.is_empty(),
        "holiday closures must remove every slot for the day"
    );

    Ok(())
}

#[laravel::test]
async fn patients_can_book_a_slot_through_the_api(app: Application) -> laravel::Result<()> {
    let service = seed_calendar(&app).await?;
    let day = next_open_day(2);
    let slot = slot_at(day, 10)?;

    let response = app
        .post("/api/bookings")
        .json(booking_payload(service.id, &slot.to_string()))
        .await;

    response.assert_created().assert_json(json!({
        "service_slug": service.slug,
        "patient_name": "Jordan Rivers",
        "patient_type": "new",
        "payment_option": "self_pay",
        "status": "confirmed",
    }));

    app.assert_database_has(
        "appointments",
        json!({ "patient_email": "jordan@example.com", "status": "confirmed" }),
    )
    .await;

    Ok(())
}

#[laravel::test]
async fn booked_slots_immediately_become_unavailable(app: Application) -> laravel::Result<()> {
    let service = seed_calendar(&app).await?;
    let day = next_open_day(2);
    let slot = slot_at(day, 10)?;

    app.post("/api/bookings")
        .json(booking_payload(service.id, &slot.to_string()))
        .await
        .assert_created();

    // A second patient browsing availability must not see the slot.
    let slots = booking::available_slots(day, &service).await?;

    assert!(
        !slots.iter().any(|candidate| candidate.start == slot),
        "a booked slot must disappear from availability"
    );

    // And a second POST to the same slot must be rejected with a friendly error.
    app.post("/api/bookings")
        .json(booking_payload(service.id, &slot.to_string()))
        .await
        .assert_unprocessable()
        .assert_invalid_messages(&[("slot_start", "just booked")]);

    Ok(())
}

#[laravel::test]
async fn concurrent_bookings_allow_exactly_one_winner(app: Application) -> laravel::Result<()> {
    let service = seed_calendar(&app).await?;
    let day = next_open_day(2);
    let slot = slot_at(day, 10)?;

    // Five patients race for the same slot. The partial unique index guarantees
    // exactly one confirmed appointment survives.
    let mut requests = Vec::new();

    for patient in 0..5 {
        let mut payload = booking_payload(service.id, &slot.to_string());
        payload["patient_email"] = json!(format!("racer{patient}@example.com"));
        requests.push(payload);
    }

    let (r1, r2, r3, r4, r5) = tokio::join!(
        app.post("/api/bookings").json(requests[0].clone()),
        app.post("/api/bookings").json(requests[1].clone()),
        app.post("/api/bookings").json(requests[2].clone()),
        app.post("/api/bookings").json(requests[3].clone()),
        app.post("/api/bookings").json(requests[4].clone()),
    );

    let statuses = [
        r1.status().as_u16(),
        r2.status().as_u16(),
        r3.status().as_u16(),
        r4.status().as_u16(),
        r5.status().as_u16(),
    ];

    let created = statuses.iter().filter(|status| **status == 201).count();
    let rejected = statuses.iter().filter(|status| **status == 422).count();

    assert_eq!(created, 1, "exactly one booking must win the race");
    assert_eq!(rejected, 4, "the losers must get a validation error");

    let confirmed = Appointment::query()
        .filter(Appointment::slot_start.eq(slot))
        .filter(Appointment::holds_slot())
        .count()
        .await?;

    assert_eq!(confirmed, 1, "the database must hold exactly one active appointment");

    Ok(())
}

#[laravel::test]
async fn past_and_invalid_slots_are_rejected(app: Application) -> laravel::Result<()> {
    let service = seed_calendar(&app).await?;

    // A timestamp in the past.
    let past = laravel::now().minus(2_i64.days()).timestamp();

    app.post("/api/bookings")
        .json(booking_payload(service.id, &past.to_string()))
        .await
        .assert_unprocessable()
        .assert_invalid(&["slot_start"]);

    // Garbage instead of a timestamp.
    app.post("/api/bookings")
        .json(booking_payload(service.id, "not-a-timestamp'; DROP TABLE services;--"))
        .await
        .assert_unprocessable()
        .assert_invalid(&["slot_start"]);

    // A timestamp beyond the booking horizon.
    let far_future = laravel::now().plus(120_i64.days()).timestamp();

    app.post("/api/bookings")
        .json(booking_payload(service.id, &far_future.to_string()))
        .await
        .assert_unprocessable()
        .assert_invalid(&["slot_start"]);

    Ok(())
}

#[laravel::test]
async fn hostile_payloads_are_rejected(app: Application) -> laravel::Result<()> {
    let service = seed_calendar(&app).await?;
    let day = next_open_day(2);
    let slot = slot_at(day, 10)?;

    let payload = serde_json::json!({
        "service_id": service.id,
        "slot_start": slot.to_string(),
        "patient_name": "<script>alert('xss')</script>",
        "patient_phone": "'; DROP TABLE appointments;--",
        "patient_email": "not-an-email",
        "patient_type": "new",
        "payment_option": "self_pay",
    });

    app.post("/api/bookings")
        .json(payload)
        .await
        .assert_unprocessable()
        .assert_invalid(&["patient_name", "patient_phone", "patient_email"])
        .assert_valid(&["slot_start"]);

    Ok(())
}

#[laravel::test]
async fn inactive_services_cannot_be_booked(app: Application) -> laravel::Result<()> {
    let service = Service::factory().inactive().create().await?;
    let day = next_open_day(2);
    let slot = slot_at(day, 10)?;

    app.post("/api/bookings")
        .json(booking_payload(service.id, &slot.to_string()))
        .await
        .assert_unprocessable()
        .assert_invalid(&["service_id"]);

    Ok(())
}

#[laravel::test]
async fn unknown_services_return_a_validation_error(app: Application) -> laravel::Result<()> {
    seed_calendar(&app).await?;
    let day = next_open_day(2);
    let slot = slot_at(day, 10)?;

    app.post("/api/bookings")
        .json(booking_payload(99_999, &slot.to_string()))
        .await
        .assert_unprocessable()
        .assert_invalid(&["service_id"]);

    Ok(())
}

#[laravel::test]
async fn bookings_outside_clinic_hours_are_refused(app: Application) -> laravel::Result<()> {
    let service = seed_calendar(&app).await?;
    let day = next_open_day(2);

    // 6 AM is before the 8 AM open.
    let early = slot_at(day, 6)?;

    app.post("/api/bookings")
        .json(booking_payload(service.id, &early.to_string()))
        .await
        .assert_unprocessable()
        .assert_invalid(&["slot_start"]);

    Ok(())
}

#[laravel::test]
async fn insurance_bookings_record_the_carrier(app: Application) -> laravel::Result<()> {
    let service = seed_calendar(&app).await?;
    let day = next_open_day(2);
    let slot = slot_at(day, 11)?;

    let mut payload = booking_payload(service.id, &slot.to_string());
    payload["patient_type"] = json!("returning");
    payload["payment_option"] = json!("insurance");
    payload["insurance_carrier"] = json!("Delta Dental");
    payload["insurance_member_id"] = json!("DD-123456");

    app.post("/api/bookings")
        .json(payload)
        .await
        .assert_created()
        .assert_json(json!({ "payment_option": "insurance" }));

    app.assert_database_has(
        "appointments",
        json!({ "insurance_carrier": "Delta Dental", "insurance_member_id": "DD-123456" }),
    )
    .await;

    let appointment = Appointment::first_where(Appointment::patient_email.eq("jordan@example.com"))
        .await?
        .expect("booked appointment");

    assert_eq!(appointment.patient_type, PatientType::Returning);
    assert_eq!(appointment.payment_option, PaymentOption::Insurance);

    Ok(())
}
