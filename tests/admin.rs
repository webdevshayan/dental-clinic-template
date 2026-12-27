use laravel::testing::prelude::*;
use laravel::time::{Timestamp, ToSpan, civil, today};

use app::models::{Appointment, AppointmentStatus, ClinicHour, Dentist, HolidayClosure, Service, User};

fn slot_at(day: civil::Date, hour: i32) -> laravel::Result<Timestamp> {
    let zoned = day
        .to_datetime(civil::Time::constant(hour as i8, 0, 0, 0))
        .in_tz("America/Chicago")?;

    Ok(zoned.timestamp())
}

/// The next Monday at least 2 days out (seeders close Sundays; avoids weekend edges).
fn next_open_day(offset_days: i64) -> civil::Date {
    let mut day = today().plus(offset_days.days());

    while day.weekday().to_sunday_zero_offset() == 0 {
        day = day.plus(1.days());
    }

    day
}

async fn owner(app: &Application) -> laravel::Result<User> {
    let user = User::factory().owner().create().await?;

    app.seed(app::seeders::clinic_hours).await;

    Ok(user)
}

#[laravel::test]
async fn guests_are_redirected_from_the_admin(app: Application) -> laravel::Result<()> {
    app.get("/admin/dashboard").await.assert_redirect();

    Ok(())
}

#[laravel::test]
async fn only_clinic_owners_reach_the_admin(app: Application) -> laravel::Result<()> {
    let staff = User::factory().staff().create().await?;
    let owner = User::factory().owner().create().await?;

    app.get("/admin/dashboard").acting_as(&staff).await.assert_status(403);

    app.get("/admin/dashboard").acting_as(&owner).await.assert_ok();

    Ok(())
}

#[laravel::test]
async fn staff_cannot_manage_services(app: Application) -> laravel::Result<()> {
    let staff = User::factory().staff().create().await?;

    let response = app
        .post("/admin/services")
        .acting_as(&staff)
        .form([
            ("name", "Bleaching Upgrade"),
            ("slug", "bleaching-upgrade"),
            ("description", "In-office whitening touch-up."),
            ("category", "cosmetic"),
            ("price_cents", "29900"),
            ("duration_minutes", "45"),
        ])
        .await;

    response.assert_status(403);

    let count = Service::query().count().await?;

    assert_eq!(count, 0);

    Ok(())
}

#[laravel::test]
async fn owners_create_and_edit_services(app: Application) -> laravel::Result<()> {
    let owner = owner(&app).await?;

    let response = app
        .post("/admin/services")
        .acting_as(&owner)
        .form([
            ("name", "In-Office Whitening"),
            ("slug", "in-office-whitening"),
            ("description", "One-visit cosmetic whitening with enamel-safe gel."),
            ("category", "cosmetic"),
            ("price_cents", "39900"),
            ("duration_minutes", "60"),
            (
                "answer_summary",
                "In-office whitening lifts stains about six shades in a single 60-minute visit.",
            ),
        ])
        .await;

    response.assert_redirect();

    let mut service = Service::first_where(Service::slug.eq("in-office-whitening"))
        .await?
        .expect("created service should exist");

    assert_eq!(service.price_cents, 39_900);
    assert!(service.active);

    app.patch(&format!("/admin/services/{}", service.id))
        .acting_as(&owner)
        .from("/admin/services")
        .form([("price_cents", "44900"), ("active", "false")])
        .await
        .assert_redirect_back();

    service.refresh().await?;

    assert_eq!(service.price_cents, 44_900);
    assert!(!service.active);

    Ok(())
}

#[laravel::test]
async fn service_validation_rejects_bad_prices(app: Application) -> laravel::Result<()> {
    let owner = owner(&app).await?;

    app.post("/admin/services")
        .acting_as(&owner)
        .from("/admin/services")
        .form([
            ("name", "Too Cheap Cleaning"),
            ("slug", "too-cheap-cleaning"),
            ("description", "Description."),
            ("category", "routine"),
            ("price_cents", "-5"),
            ("duration_minutes", "30"),
        ])
        .await
        .assert_redirect_back_with_errors(&["price_cents"]);

    Ok(())
}

#[laravel::test]
async fn owners_change_appointment_statuses(app: Application) -> laravel::Result<()> {
    let owner = owner(&app).await?;
    let service = Service::factory().create().await?;
    let mut appointment = Appointment::factory()
        .for_service(&service)
        .at(slot_at(next_open_day(3), 9)?)
        .create()
        .await?;

    app.post(&format!("/admin/appointments/{}/statuses", appointment.id))
        .acting_as(&owner)
        .from("/admin/appointments")
        .form([("status", "completed")])
        .await
        .assert_redirect_back();

    appointment.refresh().await?;

    assert_eq!(appointment.status, AppointmentStatus::Completed);

    Ok(())
}

#[laravel::test]
async fn owners_reschedule_and_conflicts_are_friendly(app: Application) -> laravel::Result<()> {
    let owner = owner(&app).await?;
    let service = Service::factory()
        .state(|service, _| service.duration_minutes(60))
        .create()
        .await?;

    let day = next_open_day(4);
    let mut target = Appointment::factory()
        .for_service(&service)
        .at(slot_at(day, 9)?)
        .create()
        .await?;
    let mut moving = Appointment::factory()
        .for_service(&service)
        .at(slot_at(day, 13)?)
        .create()
        .await?;

    // Moving onto an occupied slot fails with a field error, never a 500.
    app.post(&format!("/admin/appointments/{}/reschedules", moving.id))
        .acting_as(&owner)
        .from("/admin/appointments")
        .form([("slot_start", slot_at(day, 9)?.to_string().as_str())])
        .await
        .assert_redirect_back_with_errors(&["slot_start"]);

    // Moving to a free slot succeeds.
    app.post(&format!("/admin/appointments/{}/reschedules", moving.id))
        .acting_as(&owner)
        .from("/admin/appointments")
        .form([("slot_start", slot_at(day, 15)?.to_string().as_str())])
        .await
        .assert_redirect_back();

    moving.refresh().await?;

    assert_eq!(moving.slot_start, slot_at(day, 15)?);

    target.refresh().await?;

    assert_eq!(target.slot_start, slot_at(day, 9)?);

    Ok(())
}

#[laravel::test]
async fn providers_with_appointments_cannot_be_deleted(app: Application) -> laravel::Result<()> {
    let owner = owner(&app).await?;
    let service = Service::factory().create().await?;
    let busy = Dentist::factory().create().await?;
    let free = Dentist::factory().create().await?;

    Appointment::factory()
        .for_service(&service)
        .with_dentist(&busy)
        .at(slot_at(next_open_day(3), 10)?)
        .create()
        .await?;

    app.delete(&format!("/admin/dentists/{}", busy.id))
        .acting_as(&owner)
        .await
        .assert_status(409);

    app.delete(&format!("/admin/dentists/{}", free.id))
        .acting_as(&owner)
        .await
        .assert_redirect();

    assert!(Dentist::find(busy.id).await?.is_some());
    assert!(Dentist::find(free.id).await?.is_none());

    Ok(())
}

#[laravel::test]
async fn owners_edit_hours_and_holidays(app: Application) -> laravel::Result<()> {
    let owner = owner(&app).await?;
    let mut hour = ClinicHour::first_where(ClinicHour::for_weekday(1)).await?.unwrap();

    app.patch(&format!("/admin/hours/{}", hour.id))
        .acting_as(&owner)
        .from("/admin/hours")
        .form([
            ("opens_at_minutes", "480"),
            ("closes_at_minutes", "1020"),
            ("closed", "false"),
        ])
        .await
        .assert_redirect_back();

    hour.refresh().await?;

    assert_eq!(hour.opens_at_minutes, 480);
    assert_eq!(hour.closes_at_minutes, 1020);

    // Opening after closing is rejected with a field error.
    app.patch(&format!("/admin/hours/{}", hour.id))
        .acting_as(&owner)
        .from("/admin/hours")
        .form([
            ("opens_at_minutes", "900"),
            ("closes_at_minutes", "480"),
            ("closed", "false"),
        ])
        .await
        .assert_redirect_back_with_errors(&["opens_at_minutes"]);

    app.post("/admin/holidays")
        .acting_as(&owner)
        .from("/admin/hours")
        .form([("date", "2027-11-25"), ("label", "Thanksgiving")])
        .await
        .assert_redirect_back();

    let holiday = HolidayClosure::query().first().await?.expect("holiday saved");

    assert_eq!(holiday.label, "Thanksgiving");

    app.delete(&format!("/admin/holidays/{}", holiday.id))
        .acting_as(&owner)
        .from("/admin/hours")
        .await
        .assert_redirect_back();

    assert!(HolidayClosure::query().first().await?.is_none());

    Ok(())
}

#[laravel::test]
async fn demo_mode_blocks_account_changes(app: Application) -> laravel::Result<()> {
    let owner = User::factory().owner().create().await?;

    app.post("/api/account/password")
        .acting_as(&owner)
        .await
        .assert_status(403);
    app.post("/api/account/email")
        .acting_as(&owner)
        .await
        .assert_status(403);

    Ok(())
}

#[laravel::test]
async fn demo_one_click_login_signs_in_the_owner(app: Application) -> laravel::Result<()> {
    app.seed(app::seeders::admin_user).await;

    app.post("/demo/login").await.assert_redirect();

    Ok(())
}

#[laravel::test]
async fn admin_login_accepts_seeded_owner_credentials(app: Application) -> laravel::Result<()> {
    app.seed(app::seeders::admin_user).await;

    app.post("/admin/login")
        .form([("email", "admin@brightsmiles.example"), ("password", "demo-admin-2026")])
        .await
        .assert_redirect();

    Ok(())
}

#[laravel::test]
async fn appointments_index_requires_ownership(app: Application) -> laravel::Result<()> {
    let staff = User::factory().staff().create().await?;

    let response = app.get("/admin/appointments").acting_as(&staff).await;

    assert_eq!(response.status(), 403);

    Ok(())
}
