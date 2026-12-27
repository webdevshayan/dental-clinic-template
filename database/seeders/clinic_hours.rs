use laravel::db::seeder;
use laravel::model::create;

use crate::models::ClinicHour;

#[seeder]
pub async fn clinic_hours() -> laravel::Result<()> {
    // Clinic-local time (America/Chicago). Sunday is closed. Upserts so the
    // hourly demo reset can re-run this seeder safely.
    let rows = [
        // (weekday, opens, closes, closed)
        (0, 0, 0, true),             // Sunday
        (1, 8 * 60, 17 * 60, false), // Monday
        (2, 8 * 60, 17 * 60, false), // Tuesday
        (3, 8 * 60, 17 * 60, false), // Wednesday
        (4, 8 * 60, 17 * 60, false), // Thursday
        (5, 8 * 60, 15 * 60, false), // Friday (short day)
        (6, 9 * 60, 13 * 60, false), // Saturday morning
    ];

    for (weekday, opens, closes, closed) in rows {
        ClinicHour::update_or_create(
            ClinicHour::for_weekday(weekday),
            create!(ClinicHour {
                weekday,
                opens_at_minutes: opens,
                closes_at_minutes: closes,
                closed,
            }),
        )
        .await?;
    }

    Ok(())
}
