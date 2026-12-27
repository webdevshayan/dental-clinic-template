use laravel::testing::prelude::*;

use app::models::{
    Appointment, AppointmentStatus, ClinicHour, DemoState, Dentist, HolidayClosure, Role, Service, ServiceCategory,
    User,
};

#[laravel::test]
async fn services_round_trip_with_enum_categories(_app: Application) -> laravel::Result<()> {
    let mut service = Service::factory()
        .pediatric()
        .state(|service, _| service.price_cents(9_900).duration_minutes(60))
        .create()
        .await?;
    service.refresh().await?;

    assert_eq!(service.category, ServiceCategory::Pediatric);
    assert!(service.active);
    assert_eq!(service.price_label(), "$99");
    assert_eq!(service.duration_label(), "1 hr");

    let inactive = Service::factory().inactive().create().await?;

    assert!(!inactive.active);

    Ok(())
}

#[laravel::test]
async fn clinic_hours_unique_per_weekday(_app: Application) -> laravel::Result<()> {
    ClinicHour::factory().on(1).open_at(8 * 60, 17 * 60).create().await?;
    ClinicHour::factory().on(2).closed().create().await?;

    let monday = ClinicHour::first_where(ClinicHour::for_weekday(1)).await?.unwrap();
    let tuesday = ClinicHour::first_where(ClinicHour::for_weekday(2)).await?.unwrap();

    assert_eq!(monday.opens_at_minutes, 8 * 60);
    assert!(tuesday.closed);

    Ok(())
}

#[laravel::test]
async fn appointments_reference_services(_app: Application) -> laravel::Result<()> {
    let service = Service::factory().create().await?;
    let mut appointment = Appointment::factory().for_service(&service).create().await?;
    appointment.refresh().await?;

    assert_eq!(appointment.service_id, service.id);
    assert_eq!(appointment.status, AppointmentStatus::Confirmed);
    assert!(appointment.status.holds_slot());

    Ok(())
}

#[laravel::test]
async fn cancelled_and_no_show_rows_do_not_hold_slots(_app: Application) -> laravel::Result<()> {
    assert!(!AppointmentStatus::Cancelled.holds_slot());
    assert!(!AppointmentStatus::NoShow.holds_slot());
    assert!(AppointmentStatus::Completed.holds_slot());

    Ok(())
}

#[laravel::test]
async fn the_default_seeder_populates_the_whole_clinic(app: Application) -> laravel::Result<()> {
    app.seed(app::seeders::database).await;

    let services = Service::query().filter(Service::is_active()).count().await?;
    let dentists = Dentist::query().filter(Dentist::is_active()).count().await?;
    let hours = ClinicHour::all().await?;
    let closures = HolidayClosure::all().await?;
    let appointments = Appointment::all().await?;
    let owners = User::query().filter(User::role.eq(Role::Owner)).count().await?;

    assert!(services >= 8, "expected the full service catalog, got {services}");
    assert!(dentists >= 3, "expected three providers, got {dentists}");
    assert_eq!(hours.len(), 7, "one clinic-hours row per weekday");
    assert!(closures.len() >= 6, "expected holiday closures, got {}", closures.len());
    assert!(
        appointments.len() >= 6,
        "expected demo appointments, got {}",
        appointments.len()
    );
    assert_eq!(owners, 1, "exactly one seeded clinic owner");

    Ok(())
}

#[laravel::test]
async fn the_seeder_is_idempotent(app: Application) -> laravel::Result<()> {
    app.seed(app::seeders::database).await;
    let first = Service::query().count().await?;

    app.seed(app::seeders::database).await;
    let second = Service::query().count().await?;

    assert_eq!(first, second, "re-seeding must not duplicate services");

    Ok(())
}

#[laravel::test]
async fn demo_state_records_the_last_reset(app: Application) -> laravel::Result<()> {
    let state = DemoState::factory().create().await?;

    app.assert_model_exists(&state).await;

    Ok(())
}
