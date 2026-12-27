use laravel::model::{IntoCreate, create, factory, model};
use laravel::time::Timestamp;

#[model]
pub struct DemoState {
    pub id: i64,
    pub last_reset_at: Timestamp,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[factory(DemoState)]
pub struct DemoStateFactory;

impl DemoStateFactory {
    fn definition(_fake: &mut laravel::model::Faker) -> impl IntoCreate<DemoState> {
        create!(DemoState {
            last_reset_at: laravel::now(),
        })
    }
}
