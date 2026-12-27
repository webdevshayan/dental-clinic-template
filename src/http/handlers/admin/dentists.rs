use laravel::inertia::{self, Page, props};
use laravel::model::create;
use laravel::prelude::*;
use laravel::validation::Sometimes;

use crate::models::{AdminPolicy, Appointment, Dentist, User};

pub async fn index(user: Authenticated<User>) -> laravel::Result<Page> {
    user.authorize(AdminPolicy::manage_providers, ()).await?;

    let dentists = Dentist::query().order_by(Dentist::sort_order).get().await?;

    Ok(inertia::render("Admin/Dentists", props! { dentists }))
}

#[laravel::input(fills = Dentist)]
#[validate(authorize(AdminPolicy::manage_providers))]
pub struct NewDentist {
    #[validate(required, max_length(255))]
    pub name: String,

    #[validate(required, max_length(100))]
    pub credentials: String,

    #[validate(required, max_length(2_000))]
    pub bio: String,

    #[validate(max_items(6), each(max_length(60)))]
    pub specialties: Vec<String>,

    #[serde(default)]
    #[validate(min_value(0), max_value(1_000))]
    pub sort_order: i64,
}

pub async fn store(
    user: Authenticated<User>,
    Valid(input): Valid<NewDentist>,
) -> laravel::Result<Redirect> {
    user.authorize(AdminPolicy::manage_providers, ()).await?;

    create!(Dentist { ..input }).await?;

    Ok(redirect!(index))
}

#[laravel::input(fills = Dentist)]
#[validate(authorize(AdminPolicy::manage_providers))]
pub struct EditDentist {
    #[validate(required, max_length(255))]
    pub name: Sometimes<String>,

    #[validate(required, max_length(100))]
    pub credentials: Sometimes<String>,

    #[validate(required, max_length(2_000))]
    pub bio: Sometimes<String>,

    #[validate(max_items(6), each(max_length(60)))]
    pub specialties: Sometimes<Vec<String>>,

    pub active: Sometimes<bool>,

    #[validate(min_value(0), max_value(1_000))]
    pub sort_order: Sometimes<i64>,
}

pub async fn update(
    user: Authenticated<User>,
    mut dentist: Dentist,
    Valid(input): Valid<EditDentist>,
) -> laravel::Result<Redirect> {
    user.authorize(AdminPolicy::manage_providers, ()).await?;

    laravel::model::update!(dentist { ..input }).await?;

    Ok(Redirect::back())
}

/// POST /admin/dentists/{dentist}/activation — toggle active (soft toggle, no
/// destructive deletes: appointments keep their provider history).
pub async fn activation(
    user: Authenticated<User>,
    mut dentist: Dentist,
) -> laravel::Result<Redirect> {
    user.authorize(AdminPolicy::manage_providers, ()).await?;

    let next = !dentist.active;

    laravel::model::update!(dentist { active: next }).await?;

    Ok(Redirect::back())
}

/// DELETE /admin/dentists/{dentist} — only allowed when the provider has no
/// appointments, so history is never orphaned.
pub async fn destroy(user: Authenticated<User>, dentist: Dentist) -> laravel::Result<Redirect> {
    user.authorize(AdminPolicy::manage_providers, ()).await?;

    let referenced = Appointment::query()
        .filter(Appointment::dentist_id.eq(dentist.id))
        .count()
        .await?;

    if referenced > 0 {
        return Err(laravel::abort_with(
            409,
            "This provider has appointments on record and cannot be deleted. Deactivate instead.",
        ));
    }

    dentist.delete().await?;

    Ok(redirect!(index))
}
