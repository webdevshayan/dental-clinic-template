use laravel::http::middleware::Throttle;
use laravel::prelude::*;

use crate::http::handlers::{pages, reminders, seo, welcome};
use crate::routes::admin;

pub fn routes(route: &mut Router) {
    // Admin routes (login, dashboard, demo locks) live on the same web router
    // so they share sessions, CSRF, and Inertia wiring.
    admin::routes(route);

    route.get("/", pages::home);
    route.get("/services", pages::services_index);
    route.get("/services/{service:slug}", pages::service_show);
    route.get("/book", pages::book);
    route
        .post("/bookings", pages::booking_store)
        .middleware(Throttle::per_minute(10));
    route.get("/bookings/{appointment}/confirmation", pages::booking_confirmation);
    route.get("/faq", pages::faq);
    route.get("/about", pages::about);
    route.get("/insurance", pages::insurance);
    route.get("/contact", pages::contact);

    // Patient links from reminder texts. They are one-off transactional pages,
    // so crawlers are asked to skip them.
    route
        .get("/reminders/{appointment}/{token}/confirm", reminders::confirm)
        .with_head(laravel::head::Head::new().robots([laravel::head::Robots::NoIndex]));
    route
        .get("/reminders/{appointment}/{token}/cancel", reminders::cancel)
        .with_head(laravel::head::Head::new().robots([laravel::head::Robots::NoIndex]));

    route
        .get("/sitemap.xml", seo::sitemap)
        .with_head(laravel::head::Head::new().robots([laravel::head::Robots::NoIndex]));
    route.get("/robots.txt", seo::robots);
    route.get("/llms.txt", seo::llms);
    route.get("/services.json", seo::services_json);

    route.get("/welcome", welcome::show);

    route.fallback(async || laravel::abort(404));
}
