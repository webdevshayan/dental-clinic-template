use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use serde::Serialize;

use crate::models::{
    AdminPolicy, Appointment, AppointmentStatus, Dentist, Service, User,
};

#[derive(Serialize)]
pub struct ServiceOption {
    pub id: i64,
    pub name: String,
}

#[derive(Serialize)]
pub struct DentistOption {
    pub id: i64,
    pub name: String,
}

pub async fn index(user: Authenticated<User>) -> laravel::Result<Page> {
    user.authorize(AdminPolicy::manage_appointments, ()).await?;

    let appointments = Appointment::query()
        .with(Appointment::service)
        .order_by(Appointment::slot_start.desc())
        .limit(200)
        .get()
        .await?;

    let services = Service::query()
        .filter(Service::is_active())
        .order_by(Service::sort_order)
        .get()
        .await?;
    let dentists = Dentist::query()
        .filter(Dentist::is_active())
        .order_by(Dentist::sort_order)
        .get()
        .await?;

    Ok(inertia::render(
        "Admin/Appointments",
        props! {
            appointments,
            service_options => services.iter().map(|service| ServiceOption { id: service.id, name: service.name.clone() }).collect::<Vec<_>>(),
            dentist_options => dentists.iter().map(|dentist| DentistOption { id: dentist.id, name: dentist.name.clone() }).collect::<Vec<_>>(),
        },
    ))
}

#[laravel::input]
#[validate(authorize(AdminPolicy::manage_appointments))]
pub struct StatusChange {
    #[validate(required, one_of([AppointmentStatus::Confirmed, AppointmentStatus::Completed, AppointmentStatus::NoShow, AppointmentStatus::Cancelled]))]
    pub status: AppointmentStatus,
}

/// POST /admin/appointments/{appointment}/statuses
pub async fn store(
    user: Authenticated<User>,
    mut appointment: Appointment,
    Valid(input): Valid<StatusChange>,
) -> laravel::Result<Redirect> {
    user.authorize(AdminPolicy::manage_appointments, ()).await?;

    laravel::model::update!(appointment { status: input.status }).await?;

    Ok(Redirect::back())
}
