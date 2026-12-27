use laravel::testing::prelude::*;

use app::models::Service;
use app::seeders;

#[laravel::test]
async fn the_home_page_renders_the_full_clinic(app: Application) -> laravel::Result<()> {
    app.seed(seeders::database).await;

    app.get("/")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Home")
        .has("services")
        .has("dentists")
        .has("hours")
        .has("insurance")
        .has("facts.name")
        .has_count("services", 10);

    Ok(())
}

#[laravel::test]
async fn the_home_page_carries_structured_data(app: Application) -> laravel::Result<()> {
    app.seed(seeders::database).await;

    let response = app.get("/").await;

    response
        .assert_head()
        .title("Family & Emergency Dentist in Austin, TX · Bright Smiles Family Dentistry")
        .meta("og:site_name", "Bright Smiles Family Dentistry");

    let html = response.text();

    assert!(
        html.contains("application/ld+json"),
        "the home page must render JSON-LD structured data"
    );
    assert!(
        html.contains("\"Dentist\""),
        "the JSON-LD graph must include the Dentist entity"
    );
    assert!(
        html.contains("\"FAQPage\""),
        "the JSON-LD graph must include FAQPage for the visible FAQs"
    );
    Ok(())
}

#[laravel::test]
async fn service_pages_lead_with_a_direct_answer(app: Application) -> laravel::Result<()> {
    app.seed(seeders::database).await;

    let response = app.get("/services/root-canal-therapy").await;

    response
        .assert_ok()
        .assert_inertia()
        .component("Services/Show")
        .has("service")
        .equals("service.slug", "root-canal-therapy");

    let html = response.text();

    assert!(
        html.contains("BreadcrumbList"),
        "service pages must carry BreadcrumbList JSON-LD"
    );

    app.get("/services/missing-service").await.assert_not_found();

    Ok(())
}

#[laravel::test]
async fn the_sitemap_lists_every_public_page(app: Application) -> laravel::Result<()> {
    app.seed(seeders::database).await;

    let response = app.get("/sitemap.xml").await;

    response.assert_ok();

    let xml = response.text();

    for path in [
        "<loc>",
        "/services",
        "/book",
        "/faq",
        "/insurance",
        "/contact",
        "/services/root-canal-therapy",
        "/services/pediatric-dental-visit",
    ] {
        assert!(xml.contains(path), "sitemap must include {path}");
    }

    Ok(())
}

#[laravel::test]
async fn robots_and_llms_txt_welcome_ai_crawlers(app: Application) -> laravel::Result<()> {
    app.seed(seeders::database).await;

    let robots = app.get("/robots.txt").await;
    robots.assert_ok();

    let robots_txt = robots.text();

    assert!(robots_txt.contains("Disallow: /admin"));
    assert!(robots_txt.contains("GPTBot"));
    assert!(robots_txt.contains("PerplexityBot"));
    assert!(robots_txt.contains("ClaudeBot"));
    assert!(robots_txt.contains("Sitemap:"));

    let llms = app.get("/llms.txt").await;
    llms.assert_ok();

    let llms_txt = llms.text();

    assert!(llms_txt.contains("# Bright Smiles Family Dentistry"));
    assert!(llms_txt.contains("Root Canal Therapy"));
    assert!(llms_txt.contains("self-pay prices"));
    assert!(llms_txt.contains("Citation policy"));

    Ok(())
}

#[laravel::test]
async fn the_machine_readable_catalog_lists_services(app: Application) -> laravel::Result<()> {
    app.seed(seeders::database).await;

    app.get("/services.json").await.assert_ok().assert_json(json!({
        "currency": "USD",
        "services": [
            { "slug": "new-patient-exam-xrays", "price_cents": 9900 },
            { "slug": "routine-exam-cleaning", "price_cents": 12000 },
        ],
    }));

    Ok(())
}

#[laravel::test]
async fn the_booking_funnel_completes_through_the_web_form(app: Application) -> laravel::Result<()> {
    app.seed(seeders::database).await;

    let service = Service::first_where(Service::slug.eq("routine-exam-cleaning"))
        .await?
        .expect("seeded service");
    let service_id = service.id.to_string();

    // Pick the next open day from the booking page, then claim a real slot.
    let book_page = app.get("/book").await;
    book_page
        .assert_ok()
        .assert_inertia()
        .component("Book")
        .has("services")
        .has("days");

    let days = book_page
        .assert_inertia()
        .prop("days")
        .and_then(|value| value.as_array())
        .cloned()
        .unwrap_or_default();

    let Some(day) = days.first().and_then(|day| day.as_str()) else {
        panic!("the booking page must expose open days");
    };

    let availability = app
        .get(format!("/api/services/{service_id}/availability?date={day}"))
        .await
        .assert_ok()
        .json();

    let slot = availability["slots"][0]["slot"]
        .as_str()
        .expect("an open slot")
        .to_owned();

    let response = app
        .post("/bookings")
        .from("/book")
        .form([
            ("service_id", service_id.as_str()),
            ("slot_start", slot.as_str()),
            ("patient_name", "Taylor Demo"),
            ("patient_phone", "(512) 555-0199"),
            ("patient_email", "taylor@example.com"),
            ("patient_type", "new"),
            ("payment_option", "self_pay"),
        ])
        .await;

    let location = response
        .assert_redirect()
        .header("location")
        .expect("confirmation redirect")
        .to_string();

    assert!(
        location.contains("/confirmation"),
        "must redirect to the confirmation page: {location}"
    );

    let path = match location.split_once("/bookings/") {
        Some((_, rest)) => format!("/bookings/{rest}"),
        None => location.clone(),
    };

    let confirmation = app.get(&path).await;
    confirmation
        .assert_ok()
        .assert_inertia()
        .component("Booking/Confirmation")
        .has("appointment")
        .equals("appointment.patient_name", "Taylor Demo");

    Ok(())
}

#[laravel::test]
async fn the_booking_form_shows_friendly_errors(app: Application) -> laravel::Result<()> {
    app.seed(seeders::database).await;

    let service = Service::first_where(Service::slug.eq("routine-exam-cleaning"))
        .await?
        .expect("seeded service");
    let service_id = service.id.to_string();

    app.post("/bookings")
        .from("/book")
        .form([
            ("service_id", service_id.as_str()),
            ("slot_start", "1999-01-01T00:00:00Z"),
            ("patient_name", ""),
            ("patient_phone", "not-a-phone"),
            ("patient_email", "nope"),
            ("patient_type", "new"),
            ("payment_option", "self_pay"),
        ])
        .await
        .assert_redirect_back_with_errors(&["patient_name", "patient_phone", "patient_email"]);

    // A well-formed form with a past slot fails on the slot alone.
    app.post("/bookings")
        .from("/book")
        .form([
            ("service_id", service_id.as_str()),
            ("slot_start", "1999-01-01T00:00:00Z"),
            ("patient_name", "Taylor Demo"),
            ("patient_phone", "(512) 555-0199"),
            ("patient_email", "taylor@example.com"),
            ("patient_type", "new"),
            ("payment_option", "self_pay"),
        ])
        .await
        .assert_redirect_back_with_errors(&["slot_start"]);

    Ok(())
}

#[laravel::test]
async fn content_pages_render(app: Application) -> laravel::Result<()> {
    app.seed(seeders::database).await;

    app.get("/faq")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Faq")
        .has("faqs");

    app.get("/about")
        .await
        .assert_ok()
        .assert_inertia()
        .component("About")
        .has("dentists");

    app.get("/insurance")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Insurance")
        .has("insurance");

    app.get("/contact")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Contact")
        .has("hours");

    Ok(())
}
