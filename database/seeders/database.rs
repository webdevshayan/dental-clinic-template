use laravel::db::seeder;
use laravel::model::Faker;

use crate::seeders::{admin_user, clinic_hours, demo_appointments, dentists, holiday_closures, services};

/// Seed the application's database with the demo dental clinic.
#[seeder(default, without_events)]
pub async fn database() -> laravel::Result<()> {
    Faker::seed(4820);

    admin_user().await?;
    services().await?;
    dentists().await?;
    clinic_hours().await?;
    holiday_closures().await?;
    demo_appointments().await?;

    Ok(())
}
