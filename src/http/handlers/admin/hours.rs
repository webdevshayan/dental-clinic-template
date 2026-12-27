use laravel::inertia::{self, Page, props};
use laravel::model::create;
use laravel::prelude::*;
use laravel::validation::{invalid, Sometimes};

use crate::models::{AdminPolicy, ClinicHour, HolidayClosure, MinuteOfDay, User};

pub async fn index(user: Authenticated<User>) -> laravel::Result<Page> {
    user.authorize(AdminPolicy::manage_schedule, ()).await?;

    let hours = ClinicHour::query().order_by(ClinicHour::weekday).get().await?;
    let holidays = HolidayClosure::query()
        .order_by(HolidayClosure::date)
        .get()
        .await?;

    Ok(inertia::render(
        "Admin/Hours",
        props! { hours, holidays },
    ))
}

#[laravel::input(fills = ClinicHour)]
#[validate(authorize(AdminPolicy::manage_schedule))]
pub struct EditHours {
    #[validate(required, min_value(0), max_value(1_439))]
    pub opens_at_minutes: Sometimes<MinuteOfDay>,

    #[validate(required, min_value(0), max_value(1_439))]
    pub closes_at_minutes: Sometimes<MinuteOfDay>,

    pub closed: Sometimes<bool>,
}

/// PATCH /admin/hours/{clinic_hour}
pub async fn update_hours(
    user: Authenticated<User>,
    mut hour: ClinicHour,
    Valid(input): Valid<EditHours>,
) -> laravel::Result<Redirect> {
    user.authorize(AdminPolicy::manage_schedule, ()).await?;

    if let (Some(opens), Some(closes)) = (
        input.opens_at_minutes.present(),
        input.closes_at_minutes.present(),
    ) {
        if opens >= closes {
            invalid!(opens_at_minutes => "Opening time must be before closing time.");
        }
    }

    laravel::model::update!(hour { ..input }).await?;

    Ok(Redirect::back())
}

#[laravel::input]
#[validate(authorize(AdminPolicy::manage_schedule))]
pub struct NewHoliday {
    #[validate(required, date)]
    pub date: String,

    #[validate(required, max_length(120))]
    pub label: String,
}

/// POST /admin/holidays
pub async fn store_holiday(
    user: Authenticated<User>,
    Valid(input): Valid<NewHoliday>,
) -> laravel::Result<Redirect> {
    user.authorize(AdminPolicy::manage_schedule, ()).await?;

    let Ok(date) = input.date.parse::<laravel::time::civil::Date>() else {
        invalid!(date => "The closure date is invalid.");
    };

    create!(HolidayClosure { date, label: input.label }).await?;

    Ok(Redirect::back())
}

/// DELETE /admin/holidays/{holiday_closure}
pub async fn destroy_holiday(
    user: Authenticated<User>,
    closure: HolidayClosure,
) -> laravel::Result<Redirect> {
    user.authorize(AdminPolicy::manage_schedule, ()).await?;

    closure.delete().await?;

    Ok(Redirect::back())
}
