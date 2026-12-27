use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use serde::Serialize;

use crate::models::{AdminPolicy, Appointment, AppointmentStatus, PatientType, Service, User};

#[derive(Serialize)]
pub struct Kpis {
    pub today_count: i64,
    pub upcoming_count: i64,
    pub pending_new_patients: i64,
    pub estimated_week_revenue_cents: i64,
    pub no_show_count: i64,
}

pub async fn dashboard(user: Authenticated<User>) -> laravel::Result<Page> {
    user.authorize(AdminPolicy::view_dashboard, ()).await?;

    let now = laravel::now();
    let week_ahead = now.plus(7.days()).timestamp();

    let today_count = Appointment::query()
        .filter(Appointment::slot_start.is_today() & Appointment::holds_slot())
        .count()
        .await?;

    let upcoming_count = Appointment::query()
        .filter(
            Appointment::slot_start.gt(now.timestamp())
                & Appointment::slot_start.lt(week_ahead)
                & Appointment::holds_slot(),
        )
        .count()
        .await?;

    let pending_new_patients = Appointment::query()
        .filter(Appointment::upcoming() & Appointment::patient_type.eq(PatientType::New))
        .count()
        .await?;

    let week_appointments = Appointment::query()
        .filter(
            Appointment::slot_start.gt(now.timestamp())
                & Appointment::slot_start.lt(week_ahead)
                & Appointment::holds_slot(),
        )
        .get()
        .await?;

    let services = Service::all().await?;
    let price_by_service: std::collections::HashMap<i64, i64> = services
        .into_iter()
        .map(|service| (service.id, service.price_cents))
        .collect();

    let estimated_week_revenue_cents: i64 = week_appointments
        .iter()
        .map(|appointment| {
            price_by_service
                .get(&appointment.service_id)
                .copied()
                .unwrap_or(0)
        })
        .sum();

    let no_show_count = Appointment::query()
        .filter(Appointment::status.eq(AppointmentStatus::NoShow))
        .count()
        .await?;

    let recent = Appointment::query()
        .with(Appointment::service)
        .order_by(Appointment::slot_start)
        .limit(25)
        .get()
        .await?;

    Ok(inertia::render(
        "Admin/Dashboard",
        props! {
            kpis => Kpis {
                today_count: today_count as i64,
                upcoming_count: upcoming_count as i64,
                pending_new_patients: pending_new_patients as i64,
                estimated_week_revenue_cents,
                no_show_count: no_show_count as i64,
            },
            appointments => recent,
        },
    ))
}
