use laravel::inertia::{self, Page, props};
use laravel::model::create;
use laravel::prelude::*;
use laravel::validation::Sometimes;

use crate::models::{AdminPolicy, Service, ServiceCategory, User};

pub async fn index(user: Authenticated<User>) -> laravel::Result<Page> {
    user.authorize(AdminPolicy::manage_services, ()).await?;

    let services = Service::query().order_by(Service::sort_order).get().await?;

    Ok(inertia::render("Admin/Services", props! { services }))
}

#[laravel::input(fills = Service)]
#[validate(authorize(AdminPolicy::manage_services))]
pub struct NewService {
    #[validate(required, max_length(255))]
    pub name: String,

    #[validate(required, max_length(255), unique(Service::slug))]
    pub slug: String,

    #[validate(required)]
    pub description: String,

    #[validate(required, one_of([ServiceCategory::Routine, ServiceCategory::Emergency, ServiceCategory::Restorative, ServiceCategory::Pediatric, ServiceCategory::Cosmetic]))]
    pub category: ServiceCategory,

    #[validate(required, min_value(0), max_value(1_000_000))]
    pub price_cents: i64,

    #[validate(required, min_value(10), max_value(480))]
    pub duration_minutes: i32,

    /// GEO answer-block copy. The column is NOT NULL, so this input is
    /// excluded from mass assignment (`#[fill(skip)]`) and defaulted in
    /// `store` instead of ever writing null.
    #[fill(skip)]
    #[validate(max_length(500))]
    pub answer_summary: Option<String>,

    #[serde(default)]
    pub new_patient_only: bool,
}

pub async fn store(user: Authenticated<User>, Valid(input): Valid<NewService>) -> laravel::Result<Redirect> {
    user.authorize(AdminPolicy::manage_services, ()).await?;

    // `..input` moves the whole struct into `.fill(..)`, so the override is
    // cloned out first. The column is NOT NULL; absent copy becomes "".
    let answer_summary = input.answer_summary.clone().unwrap_or_default();

    create!(Service {
        answer_summary,
        ..input
    })
    .await?;

    Ok(redirect!(index))
}

#[laravel::input(fills = Service)]
#[validate(authorize(AdminPolicy::manage_services))]
pub struct EditService {
    #[validate(required, max_length(255))]
    pub name: Sometimes<String>,

    #[validate(required)]
    pub description: Sometimes<String>,

    #[validate(one_of([ServiceCategory::Routine, ServiceCategory::Emergency, ServiceCategory::Restorative, ServiceCategory::Pediatric, ServiceCategory::Cosmetic]))]
    pub category: Sometimes<ServiceCategory>,

    #[validate(min_value(0), max_value(1_000_000))]
    pub price_cents: Sometimes<i64>,

    #[validate(min_value(10), max_value(480))]
    pub duration_minutes: Sometimes<i32>,

    /// Edit forms always submit the full textarea, so a plain `Sometimes<String>`
    /// keeps the NOT NULL column satisfied without null semantics.
    #[validate(max_length(500))]
    pub answer_summary: Sometimes<String>,

    pub active: Sometimes<bool>,

    pub new_patient_only: Sometimes<bool>,
}

pub async fn update(
    user: Authenticated<User>,
    mut service: Service,
    Valid(input): Valid<EditService>,
) -> laravel::Result<Redirect> {
    user.authorize(AdminPolicy::manage_services, ()).await?;

    laravel::model::update!(service { ..input }).await?;

    Ok(Redirect::back())
}
