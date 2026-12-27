use laravel::db::Condition;
use laravel::model::{BelongsTo, Faker, IntoCreate, create, factory, model};

use crate::models::{Dentist, Service};
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum AppointmentStatus {
    Confirmed,
    Completed,
    NoShow,
    Cancelled,
}

impl AppointmentStatus {
    /// Statuses that hold a slot. Any other status frees the slot for rebooking.
    pub fn holds_slot(self) -> bool {
        matches!(self, AppointmentStatus::Confirmed | AppointmentStatus::Completed)
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum PatientType {
    New,
    Returning,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum PaymentOption {
    Insurance,
    SelfPay,
}

#[model]
pub struct Appointment {
    pub id: i64,
    pub service_id: i64,
    pub dentist_id: Option<i64>,
    pub patient_name: String,
    pub patient_phone: String,
    pub patient_email: String,
    pub patient_type: PatientType,
    pub payment_option: PaymentOption,
    pub insurance_carrier: Option<String>,
    pub insurance_member_id: Option<String>,
    pub notes: Option<String>,
    pub slot_start: Timestamp,
    #[default]
    pub status: AppointmentStatus,
    pub reminder_sent_at: Option<Timestamp>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub service: BelongsTo<Service>,
    #[belongs_to]
    pub dentist: BelongsTo<Option<Dentist>>,
}

impl Appointment {
    /// Scope: rows covered by the partial unique index, i.e. slots that are taken.
    pub fn holds_slot() -> Condition {
        Appointment::status.is_in([AppointmentStatus::Confirmed, AppointmentStatus::Completed])
    }

    pub fn at_slot(slot_start: Timestamp) -> Condition {
        Appointment::slot_start.eq(slot_start) & Appointment::holds_slot()
    }

    pub fn upcoming() -> Condition {
        Appointment::slot_start.is_future() & Appointment::holds_slot()
    }

    /// Scope: confirmed appointments that start between `from` (inclusive) and
    /// `until` (exclusive) and have not been reminded yet, so the no-show guard
    /// can remind exactly the appointments inside its dispatch window.
    pub fn awaiting_reminder(from: Timestamp, until: Timestamp) -> Condition {
        Appointment::status.eq(AppointmentStatus::Confirmed)
            & Appointment::slot_start.ge(from)
            & Appointment::slot_start.lt(until)
            & Appointment::reminder_sent_at.is_null()
    }
}

#[factory(Appointment)]
pub struct AppointmentFactory;

impl AppointmentFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<Appointment> {
        create!(Appointment {
            patient_name: fake.name(),
            patient_phone: fake.phone_number(),
            patient_email: fake.unique().email(),
            patient_type: PatientType::New,
            payment_option: PaymentOption::SelfPay,
            slot_start: fake.future(1.week()),
            ..
        })
    }

    pub fn for_service(self, service: &Service) -> Self {
        let service = service.clone();

        self.state(move |appointment, _| appointment.service(&service))
    }

    pub fn with_dentist(self, dentist: &Dentist) -> Self {
        let dentist = dentist.clone();

        self.state(move |appointment, _| appointment.dentist(&dentist))
    }

    pub fn at(self, slot_start: Timestamp) -> Self {
        self.state(move |appointment, _| appointment.slot_start(slot_start))
    }

    pub fn cancelled(self) -> Self {
        self.state(|appointment, _| appointment.status(AppointmentStatus::Cancelled))
    }

    pub fn completed(self) -> Self {
        self.state(|appointment, _| appointment.status(AppointmentStatus::Completed))
    }

    pub fn no_show(self) -> Self {
        self.state(|appointment, _| appointment.status(AppointmentStatus::NoShow))
    }

    pub fn insurance(self, carrier: &str) -> Self {
        let carrier = carrier.to_string();

        self.state(move |appointment, _| {
            appointment
                .payment_option(PaymentOption::Insurance)
                .insurance_carrier(Some(carrier.clone()))
        })
    }
}
