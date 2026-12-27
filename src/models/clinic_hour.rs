use laravel::db::Condition;
use laravel::model::{IntoCreate, create, factory, model};
use laravel::time::Timestamp;

/// Minutes from midnight in the clinic's local time zone (America/Chicago).
pub type MinuteOfDay = i32;

#[model]
pub struct ClinicHour {
    pub id: i64,
    /// 0 = Sunday … 6 = Saturday.
    pub weekday: i16,
    pub opens_at_minutes: MinuteOfDay,
    pub closes_at_minutes: MinuteOfDay,
    #[default]
    pub closed: bool,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

impl ClinicHour {
    pub fn for_weekday(weekday: i16) -> Condition {
        ClinicHour::weekday.eq(weekday)
    }
}

#[factory(ClinicHour)]
pub struct ClinicHourFactory;

impl ClinicHourFactory {
    fn definition(_fake: &mut laravel::model::Faker) -> impl IntoCreate<ClinicHour> {
        create!(ClinicHour {
            weekday: 1,
            opens_at_minutes: 8 * 60,
            closes_at_minutes: 17 * 60,
        })
    }

    pub fn on(self, weekday: i16) -> Self {
        self.state(move |hour, _| hour.weekday(weekday))
    }

    pub fn closed(self) -> Self {
        self.state(|hour, _| hour.closed(true))
    }

    pub fn open_at(self, opens: MinuteOfDay, closes: MinuteOfDay) -> Self {
        self.state(move |hour, _| hour.opens_at_minutes(opens).closes_at_minutes(closes))
    }
}
