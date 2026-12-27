use laravel::prelude::*;
use serde_json::json;

use crate::http::handlers::{availability, bookings, events};

pub fn routes(route: &mut Router) {
    route.get("/version", async || Json(json!({ "laravel": laravel::VERSION })));

    route.get("/services/{service}/availability", availability::show);
    route.post("/bookings", bookings::store);
    route.post("/events", events::store);
}
