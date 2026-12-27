use laravel::prelude::*;
use laravel::time::{civil::Date, today};
use laravel::validation::invalid;
use serde::Serialize;

use crate::actions::booking;
use crate::models::Service;

#[laravel::query]
#[derive(Serialize)]
pub struct AvailabilityQuery {
    /// Calendar day in the clinic's local time zone, `YYYY-MM-DD`.
    #[default]
    #[validate(date, max_length(10))]
    pub date: String,
}

#[derive(Serialize)]
pub struct SlotView {
    pub slot: String,
    pub label: String,
    pub time: String,
}

#[derive(Serialize)]
pub struct Availability {
    pub date: String,
    pub service: i64,
    pub service_slug: String,
    pub duration_minutes: i32,
    pub slots: Vec<SlotView>,
}

pub async fn show(service: Service, Query(query): Query<AvailabilityQuery>) -> laravel::Result<Json<Availability>> {
    if !service.active {
        invalid!(service_id => "This service is not currently offered.");
    }

    let day = match query.date.parse::<Date>() {
        Ok(day) => day,
        Err(_) => today(),
    };

    let slots = booking::available_slots(day, &service)
        .await?
        .into_iter()
        .map(|slot| SlotView {
            slot: slot.start.to_string(),
            label: slot.label,
            time: slot.time_label,
        })
        .collect();

    Ok(Json(Availability {
        date: day.to_string(),
        service: service.id,
        service_slug: service.slug,
        duration_minutes: service.duration_minutes,
        slots,
    }))
}
