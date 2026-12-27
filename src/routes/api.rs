use laravel::auth::Authenticate;
use laravel::http::middleware::Throttle;
use laravel::prelude::*;
use serde_json::json;

use crate::http::handlers::{availability, bookings, events, reminders};

pub fn routes(route: &mut Router) {
    route.get("/version", async || Json(json!({ "laravel": laravel::VERSION })));

    route
        .get("/services/{service}/availability", availability::show)
        .middleware(Throttle::per_minute(120));
    route
        .post("/bookings", bookings::store)
        .middleware(Throttle::per_minute(10));
    route.post("/events", events::store);

    route
        .post("/reminders/dispatch", reminders::dispatch)
        .middleware(Authenticate);
}
