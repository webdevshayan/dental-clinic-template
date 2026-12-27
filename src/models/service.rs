use laravel::db::Condition;
use laravel::model::{Faker, IntoCreate, create, factory, model};
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum ServiceCategory {
    Routine,
    Emergency,
    Restorative,
    Pediatric,
    Cosmetic,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum ServiceCategoryFilter {
    Routine,
    Emergency,
    Restorative,
    Pediatric,
    Cosmetic,
    All,
}

#[model]
pub struct Service {
    pub id: i64,
    pub slug: String,
    pub name: String,
    pub description: String,
    pub category: ServiceCategory,
    pub price_cents: i64,
    pub duration_minutes: i32,
    #[default]
    pub new_patient_only: bool,
    #[default]
    pub active: bool,
    pub answer_summary: String,
    #[default]
    pub sort_order: i64,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

impl Service {
    pub fn is_active() -> Condition {
        Service::active.eq(true)
    }

    pub fn in_category(category: ServiceCategory) -> Condition {
        Service::category.eq(category)
    }

    pub fn price_label(&self) -> String {
        format!("${}", self.price_cents / 100)
    }

    pub fn duration_label(&self) -> String {
        if self.duration_minutes >= 60 {
            let hours = self.duration_minutes / 60;
            let minutes = self.duration_minutes % 60;

            if minutes == 0 {
                format!("{hours} hr")
            } else {
                format!("{hours} hr {minutes} min")
            }
        } else {
            format!("{} min", self.duration_minutes)
        }
    }
}

#[factory(Service)]
pub struct ServiceFactory;

impl ServiceFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<Service> {
        create!(Service {
            slug: fake.slug(),
            name: fake.words(3),
            description: fake.paragraph(),
            category: ServiceCategory::Routine,
            price_cents: fake.number(10_000..=50_000),
            duration_minutes: 60,
            answer_summary: fake.sentence(),
            sort_order: 0,
        })
    }

    pub fn inactive(self) -> Self {
        self.state(|service, _| service.active(false))
    }

    pub fn emergency(self) -> Self {
        self.state(|service, _| service.category(ServiceCategory::Emergency))
    }

    pub fn pediatric(self) -> Self {
        self.state(|service, _| service.category(ServiceCategory::Pediatric))
    }
}
