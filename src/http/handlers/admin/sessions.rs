use laravel::auth::Auth;
use laravel::auth::RedirectIfAuthenticated;
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use crate::config::Clinic;
use crate::models::User;

/// GET /admin/login — marked as the application's login page so the
/// Authenticate middleware redirects guests here.
#[laravel::auth::page(login)]
pub async fn create() -> Page {
    inertia::render("Admin/Login", props! {})
}

/// POST /admin/login
pub async fn store(
    auth: Auth<User>,
    Valid(form): Valid<Login>,
) -> laravel::Result<Redirect> {
    auth.attempt(&form.email, &form.password).await?;

    Ok(Redirect::intended(super::dashboard::dashboard, ()))
}

/// POST /logout
pub async fn destroy(auth: Auth<User>) -> laravel::Result<Redirect> {
    auth.logout().await?;

    Ok(redirect!(crate::http::handlers::pages::home))
}

/// POST /demo/login — the demo bar's one-click clinic-admin login. Only works
/// while demo mode is on, and always logs in with the seeded demo credentials
/// from configuration, never from the request.
pub async fn demo_login(auth: Auth<User>) -> laravel::Result<Redirect> {
    let config = laravel::config();
    let clinic = config.section::<Clinic>().clone();

    laravel::abort_if(!clinic.demo_mode, 403)?;

    auth.attempt(
        &clinic.demo_admin_email,
        &laravel::hash::Password::from(clinic.demo_admin_password.clone()),
    )
    .await?;

    Ok(redirect!(super::dashboard::dashboard, ()))
}

/// GET /admin — guest-friendly alias that redirects into the dashboard when
/// already signed in (used by the demo bar's "Admin dashboard" link).
pub async fn entry() -> laravel::Result<Redirect> {
    Ok(redirect!(super::dashboard::dashboard, ()))
}

#[laravel::input]
#[validate(anyone, form = "login")]
pub struct Login {
    #[validate(required, email)]
    pub email: String,

    #[validate(required)]
    pub password: laravel::hash::Password,
}

// Silence the unused-import lint for the middleware used by routes.
#[allow(unused_imports)]
use RedirectIfAuthenticated as _RedirectIfAuthenticated;
