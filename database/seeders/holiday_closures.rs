use laravel::db::seeder;
use laravel::model::row;
use laravel::time::civil::Date;

use crate::models::HolidayClosure;

#[seeder]
pub async fn holiday_closures() -> laravel::Result<()> {
    // US holiday closures for 2027. Dates follow the federal holiday calendar.
    let rows = [
        ("2027-01-01", "New Year's Day"),
        ("2027-05-31", "Memorial Day"),
        ("2027-07-05", "Independence Day (observed)"),
        ("2027-09-06", "Labor Day"),
        ("2027-11-25", "Thanksgiving Day"),
        ("2027-11-26", "Day after Thanksgiving"),
        ("2027-12-24", "Christmas Eve"),
        ("2027-12-27", "Christmas Day (observed)"),
    ];

    HolidayClosure::insert(rows.map(|(date, label)| {
        row!(HolidayClosure {
            date: date.parse::<Date>().expect("valid ISO date"),
            label,
        })
    }))
    .await?;

    Ok(())
}
