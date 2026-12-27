use crate::config::Clinic;
use laravel::head::{self, Head, OgImage, OgType};
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use laravel::time::Dates;
use laravel::time::today;
use serde::Serialize;
use serde_json::json;

use crate::actions::booking;
use crate::http::handlers::bookings::NewBooking;
use crate::models::{Appointment, ClinicHour, Dentist, HolidayClosure, Service};
use laravel::validation::{Valid, invalid};

/// Static, cite-worthy clinic facts used by pages and the JSON-LD graph.
#[derive(Serialize)]
pub struct ClinicFacts {
    pub name: String,
    pub legal_name: String,
    pub street: String,
    pub city: String,
    pub state: String,
    pub zip: String,
    pub phone: String,
    pub email: String,
    pub timezone: String,
    pub tagline: String,
    pub latitude: f64,
    pub longitude: f64,
}

pub fn facts() -> ClinicFacts {
    let clinic = laravel::config().section::<Clinic>().clone();

    ClinicFacts {
        name: clinic.name.clone(),
        legal_name: clinic.legal_name,
        street: clinic.street,
        city: clinic.city,
        state: clinic.state,
        zip: clinic.zip,
        phone: clinic.phone,
        email: clinic.email,
        timezone: clinic.timezone,
        tagline: clinic.tagline,
        latitude: clinic.latitude,
        longitude: clinic.longitude,
    }
}

const INSURANCE_BADGES: [&str; 8] = [
    "Delta Dental",
    "Cigna",
    "Aetna",
    "MetLife",
    "Guardian",
    "Blue Cross Blue Shield",
    "UnitedHealthcare",
    "Self-pay welcome",
];

const FAQS: [(&str, &str); 8] = [
    (
        "Do you take my insurance?",
        "We are in-network with most major PPO plans including Delta Dental, Cigna, Aetna, MetLife, Guardian, and Blue Cross Blue Shield. Bring your card to your first visit and we will verify your benefits before treatment, so there are no surprises. No insurance? Our self-pay prices are listed openly on every service page.",
    ),
    (
        "How much does a cleaning cost without insurance?",
        "A routine exam and cleaning is $120 self-pay. A first visit with X-rays is $99. Every price on this site is the real price you pay — we do not add surprise fees, and we will always tell you the cost before we start any treatment.",
    ),
    (
        "Can I be seen today for a toothache?",
        "Yes. We hold same-day emergency slots every working day for toothaches, swelling, and broken teeth. Book the 'Toothache / Emergency Exam' online for the fastest path, or call us and we will fit you in. The 30-minute exam finds the cause and starts pain relief.",
    ),
    (
        "What happens at a first visit?",
        "A first visit takes about an hour: digital X-rays, a gum health check, an oral cancer screening, and a thorough exam. You leave with a clear, plain-English explanation of anything we find and a written treatment plan with prices. Nothing happens without your say-so.",
    ),
    (
        "Do you treat children?",
        "Yes — Dr. Chen leads our pediatric program and sees children from age one up. First visits are deliberately short and friendly so kids leave thinking the dentist is a normal place, and parents get honest coaching on brushing, diet, fluoride, and sealants.",
    ),
    (
        "How often should I get a cleaning?",
        "Twice a year for most patients. Regular cleanings are the cheapest dental work you will ever buy: they catch problems while they are still small and cheap to fix. Patients with gum disease may need deep cleanings on a 3–4 month cycle instead.",
    ),
    (
        "What if I need to cancel or reschedule?",
        "Life happens. Call or email us at least 24 hours ahead and we will move your appointment with no fee. Repeated same-day no-shows may limit online booking so the slots stay available for patients who need them.",
    ),
    (
        "Is the dental X-ray safe?",
        "Modern digital X-rays use a fraction of the radiation of older film systems — a full set is comparable to a few days of normal background radiation. We only take the images your diagnosis actually needs, and we are happy to explain exactly why each one is taken.",
    ),
];

fn merge_page_head(title: &str, description: &str, path: &str) {
    let config = laravel::config();
    let clinic = config.section::<Clinic>().clone();
    let base = config.app.url.clone();

    head::merge(
        Head::new()
            .title(title)
            .description(description)
            .og_type(OgType::Website)
            .og_site_name(&clinic.name)
            .og_image(
                OgImage::new(format!("{base}/images/og.svg"))
                    .alt(&clinic.name)
                    .size(1200, 630),
            )
            .canonical_url(format!("{base}{path}")),
    );
}

pub async fn home() -> laravel::Result<Page> {
    let clinic = laravel::config().section::<Clinic>().clone();
    let base = laravel::config().app.url.clone();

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
    let hours = ClinicHour::query().order_by(ClinicHour::weekday).get().await?;

    merge_page_head(
        "Family & Emergency Dentist in Austin, TX",
        "Bright Smiles Family Dentistry offers gentle cleanings, same-day emergency care, fillings, and children's dentistry in Austin, TX. Transparent pricing, most PPO insurance accepted. Book online in under two minutes.",
        "/",
    );

    let mut dentist_schema = head::schema::Thing::new("Dentist")
        .set("name", &clinic.name)
        .set("url", &base)
        .set("telephone", &clinic.phone)
        .set("email", &clinic.email)
        .set("priceRange", "$")
        .set(
            "address",
            json!({
                "@type": "PostalAddress",
                "streetAddress": clinic.street,
                "addressLocality": clinic.city,
                "addressRegion": clinic.state,
                "postalCode": clinic.zip,
                "addressCountry": "US",
            }),
        )
        .set(
            "geo",
            json!({ "@type": "GeoCoordinates", "latitude": clinic.latitude, "longitude": clinic.longitude }),
        )
        .set("image", format!("{base}/images/og.svg"))
        .set("medicalSpecialty", "Dentistry");

    let open_hours: Vec<_> = hours
        .iter()
        .filter(|hour| !hour.closed)
        .map(|hour| {
            json!({
                "@type": "OpeningHoursSpecification",
                "dayOfWeek": weekday_name(hour.weekday),
                "opens": minutes_to_time(hour.opens_at_minutes),
                "closes": minutes_to_time(hour.closes_at_minutes),
            })
        })
        .collect();

    if !open_hours.is_empty() {
        dentist_schema = dentist_schema.set("openingHoursSpecification", open_hours);
    }

    head::merge(
        Head::new()
            .schema(dentist_schema)
            .schema(head::schema::WebSite::new().name(&clinic.name).url(&base))
            .schema(faq_schema(&FAQS)),
    );

    Ok(inertia::render(
        "Home",
        props! {
            services,
            dentists,
            hours,
            faqs => FAQS,
            insurance => INSURANCE_BADGES,
            facts => facts(),
        },
    ))
}

pub async fn services_index() -> laravel::Result<Page> {
    let services = Service::query()
        .filter(Service::is_active())
        .order_by(Service::sort_order)
        .get()
        .await?;

    merge_page_head(
        "Dental Services & Transparent Pricing",
        "Every dental service with its real price and visit length: cleanings, emergency exams, fillings, root canals, children's dentistry, and whitening. No surprise fees, ever.",
        "/services",
    );

    head::merge(
        Head::new().schema(
            head::schema::Breadcrumbs::new()
                .item("Home", route!(home)?)
                .item("Services", route!(services_index)?),
        ),
    );

    Ok(inertia::render("Services/Index", props! { services }))
}

pub async fn service_show(service: Service) -> laravel::Result<Page> {
    laravel::abort_if(!service.active, 404)?;

    let dentists = Dentist::query()
        .filter(Dentist::is_active())
        .order_by(Dentist::sort_order)
        .get()
        .await?;

    merge_page_head(
        &format!("{} — price, duration, what to expect", service.name),
        &service.answer_summary,
        &format!("/services/{}", service.slug),
    );

    head::merge(
        Head::new()
            .schema(
                head::schema::Thing::new("MedicalProcedure")
                    .set("name", &service.name)
                    .set("howPerformed", &service.description),
            )
            .schema(
                head::schema::Breadcrumbs::new()
                    .item("Home", route!(home)?)
                    .item("Services", route!(services_index)?)
                    .item(&service.name, route!(service_show, &service)?),
            ),
    );

    Ok(inertia::render(
        "Services/Show",
        props! {
            service,
            dentists,
            related => related_services(&service).await?,
        },
    ))
}

async fn related_services(service: &Service) -> laravel::Result<Vec<Service>> {
    Service::query()
        .filter(Service::is_active() & !Service::id.eq(service.id))
        .order_by(Service::sort_order)
        .limit(3)
        .get()
        .await
}

pub async fn book() -> laravel::Result<Page> {
    let services = Service::query()
        .filter(Service::is_active())
        .order_by(Service::sort_order)
        .get()
        .await?;

    let days = open_days(14).await?;

    merge_page_head(
        "Book an Appointment Online",
        "Pick a service, choose a real-time open slot, and confirm your visit in three steps. Same-day emergency slots are held every working day.",
        "/book",
    );

    Ok(inertia::render("Book", props! { services, days }))
}

/// The next `count` clinic-open calendar days (Sundays closed, holidays excluded).
pub async fn open_days(count: usize) -> laravel::Result<Vec<String>> {
    let mut days = Vec::with_capacity(count);
    let mut day = today();

    while days.len() < count {
        let weekday = day.weekday().to_sunday_zero_offset();

        let closed = weekday == 0
            || HolidayClosure::first_where(HolidayClosure::date.eq(day))
                .await?
                .is_some();

        if !closed {
            days.push(day.to_string());
        }

        day = day.plus(1.days());
    }

    Ok(days)
}

/// Inertia form endpoint: same validation as the JSON API, redirect to the
/// confirmation page on success.
pub async fn booking_store(Valid(form): Valid<NewBooking>) -> laravel::Result<Redirect> {
    let Some(service) = Service::find(form.service_id).await? else {
        invalid!(service_id => "The selected service is invalid.");
    };

    if !service.active {
        invalid!(service_id => "This service is not currently offered.");
    }

    let Ok(slot_start) = form.slot_start.parse::<laravel::time::Timestamp>() else {
        invalid!(slot_start => "The selected time is invalid. Please pick a slot again.");
    };

    let earliest: laravel::time::Timestamp = laravel::now().plus(booking::MIN_LEAD_MINUTES.minutes()).timestamp();

    if slot_start.is_past() || slot_start < earliest {
        invalid!(slot_start => "The selected time is in the past. Please pick an upcoming slot.");
    }

    let patient = booking::NewPatient {
        name: form.patient_name,
        phone: form.patient_phone,
        email: form.patient_email,
        patient_type: form.patient_type,
        payment_option: form.payment_option,
        insurance_carrier: form.insurance_carrier,
        insurance_member_id: form.insurance_member_id,
        notes: form.notes,
    };

    let appointment = match booking::claim_slot(&service, slot_start, patient).await? {
        Ok(appointment) => appointment,
        Err(_) => {
            invalid!(slot_start => "That time was just booked. Please choose another slot.");
        }
    };

    Ok(redirect!(booking_confirmation, &appointment))
}

pub async fn booking_confirmation(appointment: Appointment) -> laravel::Result<Page> {
    let service = Service::find(appointment.service_id)
        .await?
        .ok_or_else(|| laravel::abort(404))?;

    merge_page_head(
        "Appointment Confirmed",
        "Your dental appointment is confirmed. We look forward to seeing you.",
        &format!("/bookings/{}/confirmation", appointment.id),
    );

    Ok(inertia::render(
        "Booking/Confirmation",
        props! {
            appointment,
            service,
            facts => facts(),
        },
    ))
}

pub async fn faq() -> laravel::Result<Page> {
    merge_page_head(
        "Frequently Asked Questions",
        "Straight answers about insurance, pricing, same-day emergency visits, first appointments, children's dentistry, X-ray safety, and cancellations.",
        "/faq",
    );

    head::merge(
        Head::new().schema(
            head::schema::Breadcrumbs::new()
                .item("Home", route!(home)?)
                .item("FAQ", route!(faq)?),
        ),
    );

    Ok(inertia::render("Faq", props! { faqs => FAQS, facts => facts() }))
}

pub async fn about() -> laravel::Result<Page> {
    let dentists = Dentist::query()
        .filter(Dentist::is_active())
        .order_by(Dentist::sort_order)
        .get()
        .await?;

    merge_page_head(
        "About Our Practice",
        "Who we are, the providers you will meet, and the standards we hold ourselves to: transparent pricing, gentle care, and honest treatment plans.",
        "/about",
    );

    head::merge(
        Head::new().schema(
            head::schema::Breadcrumbs::new()
                .item("Home", route!(home)?)
                .item("About", route!(about)?),
        ),
    );

    Ok(inertia::render("About", props! { dentists, facts => facts() }))
}

pub async fn insurance() -> laravel::Result<Page> {
    merge_page_head(
        "Insurance & Self-Pay",
        "We accept most major PPO dental plans and verify your benefits before treatment. No insurance? Every service page lists the real self-pay price.",
        "/insurance",
    );

    head::merge(
        Head::new().schema(
            head::schema::Breadcrumbs::new()
                .item("Home", route!(home)?)
                .item("Insurance", route!(insurance)?),
        ),
    );

    Ok(inertia::render(
        "Insurance",
        props! { insurance => INSURANCE_BADGES, facts => facts() },
    ))
}

pub async fn contact() -> laravel::Result<Page> {
    let hours = ClinicHour::query().order_by(ClinicHour::weekday).get().await?;

    merge_page_head(
        "Contact & Location",
        "Call, email, or drop in. We hold same-day emergency slots every working day for toothaches and broken teeth.",
        "/contact",
    );

    head::merge(
        Head::new().schema(
            head::schema::Breadcrumbs::new()
                .item("Home", route!(home)?)
                .item("Contact", route!(contact)?),
        ),
    );

    Ok(inertia::render("Contact", props! { hours, facts => facts() }))
}

fn faq_schema(faqs: &[(&str, &str)]) -> head::schema::Faq {
    let mut schema = head::schema::Faq::new();

    for (question, answer) in faqs {
        schema = schema.question(*question, *answer);
    }

    schema
}

fn weekday_name(weekday: i16) -> &'static str {
    match weekday {
        0 => "Sunday",
        1 => "Monday",
        2 => "Tuesday",
        3 => "Wednesday",
        4 => "Thursday",
        5 => "Friday",
        _ => "Saturday",
    }
}

fn minutes_to_time(minute: i32) -> String {
    format!("{:02}:{:02}", minute / 60, minute % 60)
}
