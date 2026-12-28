use laravel::auth::{Authenticate, RedirectIfAuthenticated};
use laravel::http::middleware::{PreventRequestForgery, Throttle};
use laravel::prelude::*;

use crate::http::handlers::{admin, reminders};

pub fn routes(route: &mut Router) {
    // One-click demo login must stay reachable without a session, but is
    // throttled so it can't be hammered.
    route
        .post("/demo/login", admin::sessions::demo_login)
        .middleware(Throttle::per_minute(10));

    route.get("/admin", admin::sessions::entry);

    route
        .prefix("/admin")
        .middleware(RedirectIfAuthenticated)
        .group(|route| {
            route.get("/login", admin::sessions::create);
            // auth.attempt already throttles attempts; this also limits the
            // route itself so bursts of requests never reach the hasher.
            route
                .post("/login", admin::sessions::store)
                .middleware(Throttle::per_minute(10));
        });

    route.post("/logout", admin::sessions::destroy);

    route.prefix("/admin").middleware(Authenticate).group(|route| {
        route.get("/dashboard", admin::dashboard::dashboard);

        route.get("/appointments", admin::appointments::index);
        route.post("/appointments/{appointment}/statuses", admin::appointments::store);
        route.post(
            "/appointments/{appointment}/reschedules",
            admin::appointment_reschedules::store,
        );

        route.get("/services", admin::services::index);
        route.post("/services", admin::services::store);
        route.patch("/services/{service}", admin::services::update);

        route.get("/dentists", admin::dentists::index);
        route.post("/dentists", admin::dentists::store);
        route.patch("/dentists/{dentist}", admin::dentists::update);
        route.post("/dentists/{dentist}/activation", admin::dentists::activation);
        route.delete("/dentists/{dentist}", admin::dentists::destroy);

        route.get("/hours", admin::hours::index);
        route.patch("/hours/{clinic_hour}", admin::hours::update_hours);
        route.post("/holidays", admin::hours::store_holiday);
        route.delete("/holidays/{holiday_closure}", admin::hours::destroy_holiday);
    });

    // No-show guard trigger for admins and cron (docs/REMINDERS.md). It lives on
    // the web router so it authenticates through the session, but it is a
    // machine-to-machine JSON endpoint, so it opts out of request-forgery
    // protection the way a webhook route does. Guests get a 401, non-staff a 403.
    route
        .post("/api/reminders/dispatch", reminders::dispatch)
        .middleware(Authenticate)
        .without_middleware::<PreventRequestForgery>();

    // Demo-mode locks: these endpoints exist only to be refused.
    route.post("/api/account/password", admin::account_locks::update_password);
    route.post("/api/account/email", admin::account_locks::update_email);
}
