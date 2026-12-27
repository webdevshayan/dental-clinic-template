use laravel::testing::prelude::*;

use app::actions::demo_reset;
use app::models::{Appointment, DemoState, Service};

#[laravel::test]
async fn every_response_carries_hardening_headers(app: Application) -> laravel::Result<()> {
    let response = app.get("/").await;

    response
        .assert_header_contains("X-Frame-Options", "SAMEORIGIN")
        .assert_header_contains("X-Content-Type-Options", "nosniff")
        .assert_header_contains("Content-Security-Policy", "default-src 'self'")
        .assert_header_contains("Content-Security-Policy", "frame-ancestors 'self'")
        .assert_header_contains("Referrer-Policy", "strict-origin-when-cross-origin")
        .assert_header_contains("Permissions-Policy", "geolocation=()");

    Ok(())
}

#[laravel::test]
async fn booking_requests_are_rate_limited(app: Application) -> laravel::Result<()> {
    let payload = json!({
        "service_id": 999,
        "slot_start": "2027-01-02T09:00:00-06:00",
        "patient_name": "Throttle Tester",
        "patient_phone": "(512) 555-0142",
        "patient_email": "throttle@example.com",
        "patient_type": "new",
        "payment_option": "self_pay",
    });

    // The 11th request inside a minute exceeds the per-minute throttle and gets
    // a 429 with a Retry-After hint, no matter whether earlier ones were 201
    // or 422.
    let mut last = None;

    for _ in 0..11 {
        last = Some(app.post("/api/bookings").json(&payload).await);
    }

    let last = last.expect("at least one request");

    last.assert_status(429);
    last.assert_header_present("Retry-After");

    Ok(())
}

#[laravel::test]
async fn demo_login_is_throttled(app: Application) -> laravel::Result<()> {
    app.seed(app::seeders::admin_user).await;

    let mut last = None;

    for _ in 0..11 {
        last = Some(app.post("/demo/login").await);
    }

    last.expect("at least one request").assert_status(429);

    Ok(())
}

#[laravel::test]
async fn demo_reset_restores_canonical_state(app: Application) -> laravel::Result<()> {
    app.seed(app::seeders::database).await;

    // A visitor books a slot and an admin edits a seeded service price.
    let visitor = Appointment::factory()
        .for_service(&Service::query().first().await?.expect("seeded service"))
        .create()
        .await?;

    let mut service = Service::query().first().await?.expect("seeded service");
    let original_price = service.price_cents;

    laravel::model::update!(service { price_cents: 123_456 }).await?;
    appointment_count().await?;

    demo_reset::reset_demo_data().await?;

    // The seeded price is back to its canonical value.
    let service = Service::find(service.id).await?.expect("service still exists");

    assert_eq!(service.price_cents, original_price);

    // The visitor booking is gone and only the canonical sample set remains.
    assert!(Appointment::find(visitor.id).await?.is_none());
    let restored = appointment_count().await?;
    assert_eq!(restored, 8, "six samples plus two history rows");

    // The reset is recorded.
    let state = DemoState::query().first().await?.expect("demo state row");

    assert!(state.last_reset_at > laravel::now().minus(2_i64.minutes()).timestamp());

    Ok(())
}

#[laravel::test]
async fn demo_reset_is_idempotent(app: Application) -> laravel::Result<()> {
    app.seed(app::seeders::database).await;

    demo_reset::reset_demo_data().await?;
    demo_reset::reset_demo_data().await?;

    assert_eq!(appointment_count().await?, 8);

    Ok(())
}

async fn appointment_count() -> laravel::Result<u64> {
    Appointment::query().count().await
}
