use laravel::model::{Faker, IntoCreate, create, factory, model};
use laravel::prelude::*;
use laravel::time::Timestamp;
use laravel::time::civil::Date;

#[model]
pub struct HolidayClosure {
    pub id: i64,
    pub date: Date,
    pub label: String,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[factory(HolidayClosure)]
pub struct HolidayClosureFactory;

impl HolidayClosureFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<HolidayClosure> {
        create!(HolidayClosure {
            date: fake.past_date(30.days()),
            label: fake.words(2),
        })
    }

    pub fn on(self, date: Date, label: &str) -> Self {
        let label = label.to_string();

        self.state(move |closure, _| closure.date(date).label(&label))
    }
}
