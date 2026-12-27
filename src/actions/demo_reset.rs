//! Hourly demo reset: puts the whole clinic back into its canonical demo state
//! without downtime. Every write happens inside one transaction, so readers
//! always see either the previous consistent state or the fresh one — never a
//! half-reset clinic.

use laravel::db;

use crate::config::Clinic;
use crate::models::{Appointment, DemoState};
use crate::seeders;

/// Restore canonical demo content and record the reset time.
///
/// - Appointments (demo samples plus anything visitors booked) are wiped and
///   re-seeded, which frees every slot for the fresh sample set.
/// - Services, providers, hours, holidays, and the demo admin are restored
///   with the idempotent upsert seeders, undoing any admin edits.
/// - `demo_states.last_reset_at` records when the reset ran.
///
/// A no-op while `DEMO_MODE` is disabled, so production deployments can ship
/// the scheduler unchanged.
pub async fn reset_demo_data() -> laravel::Result<()> {
    let config = laravel::config();
    let clinic = config.section::<Clinic>().clone();

    if !clinic.demo_mode {
        return Ok(());
    }

    db::transaction(async |_tx| {
        Appointment::query().delete().await?;

        seeders::services().await?;
        seeders::dentists().await?;
        seeders::clinic_hours().await?;
        seeders::holiday_closures().await?;
        seeders::admin_user().await?;
        seeders::demo_appointments().await?;

        mark_reset().await?;

        Ok(())
    })
    .await
}

/// Upsert the single demo-state row that records the last reset time.
async fn mark_reset() -> laravel::Result<()> {
    let now = laravel::now();

    match DemoState::query().first().await? {
        Some(mut state) => {
            laravel::model::update!(state { last_reset_at: now }).await?;
        }
        None => {
            laravel::model::create!(DemoState { last_reset_at: now }).await?;
        }
    }

    Ok(())
}
