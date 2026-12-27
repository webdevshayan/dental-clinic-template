use laravel::db;
use laravel::db::Condition;
use laravel::model::{Faker, IntoCreate, create, factory, model};
use laravel::time::Timestamp;

#[model]
pub struct Dentist {
    pub id: i64,
    pub name: String,
    pub credentials: String,
    pub bio: String,
    pub specialties: db::Json<Vec<String>>,
    #[default]
    pub active: bool,
    #[default]
    pub sort_order: i64,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

impl Dentist {
    pub fn is_active() -> Condition {
        Dentist::active.eq(true)
    }
}

#[factory(Dentist)]
pub struct DentistFactory;

impl DentistFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<Dentist> {
        create!(Dentist {
            name: format!("Dr. {}", fake.name()),
            credentials: "DDS",
            bio: fake.paragraph(),
            specialties: Vec::from([fake.word()]),
            sort_order: 0,
        })
    }

    pub fn inactive(self) -> Self {
        self.state(|dentist, _| dentist.active(false))
    }
}
