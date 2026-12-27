use laravel::prelude::*;

use crate::config::Clinic;
use crate::models::User;

/// POST /api/account/password — deliberately refuses account mutation while the
/// template runs in demo mode. The endpoint exists so the lock is explicit and
/// testable rather than implied by absence.
pub async fn update_password(_user: Authenticated<User>) -> laravel::Result<StatusCode> {
    demo_lock()?;

    Ok(StatusCode::NO_CONTENT)
}

/// POST /api/account/email — same lock as the password.
pub async fn update_email(_user: Authenticated<User>) -> laravel::Result<StatusCode> {
    demo_lock()?;

    Ok(StatusCode::NO_CONTENT)
}

fn demo_lock() -> laravel::Result<()> {
    let config = laravel::config();
    let clinic = config.section::<Clinic>().clone();

    if clinic.demo_mode {
        return Err(laravel::abort_with(403, "Demo mode is read-only for accounts."));
    }

    Ok(())
}

// Keep the User import meaningful for future non-demo implementations.
#[allow(unused)]
type _DemoUser = User;
