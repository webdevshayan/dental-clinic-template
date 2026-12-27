mod inspire;

use laravel::schedule::{self, Schedule};

use crate::actions::demo_reset;

#[schedule::tasks]
fn schedule(schedule: &mut Schedule) {
    schedule.command("inspire").hourly();

    // Demo data resets hourly without downtime; the function itself no-ops
    // when DEMO_MODE is off, so production schedules can ship unchanged.
    schedule
        .call(|| async {
            if let Err(error) = demo_reset::reset_demo_data().await {
                tracing::error!(?error, "hourly demo reset failed");
            }
        })
        .hourly();
}
