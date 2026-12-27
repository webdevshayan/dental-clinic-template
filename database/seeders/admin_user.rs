use crate::config::Clinic;
use crate::models::Role;
use laravel::db::seeder;
use laravel::model::create;

use crate::models::User;

/// Seed the demo clinic owner account from configured demo credentials.
#[seeder]
pub async fn admin_user() -> laravel::Result<()> {
    let config = laravel::config();
    let clinic = config.section::<Clinic>().clone();

    User::first_or_create(
        User::email.eq(&clinic.demo_admin_email),
        create!(User {
            name: "Clinic Owner",
            password: &clinic.demo_admin_password,
            email_verified_at: laravel::now(),
            role: Role::Owner,
            ..
        }),
    )
    .await?;

    Ok(())
}
