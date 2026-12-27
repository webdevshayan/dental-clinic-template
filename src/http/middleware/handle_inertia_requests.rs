use crate::config::Clinic;
use crate::models::User;
use laravel::inertia::{self, Props, props};
use laravel::prelude::*;
use serde_json::json;

pub struct HandleInertiaRequests;

impl inertia::Middleware for HandleInertiaRequests {
    async fn share(&self, request: &Request) -> laravel::Result<Props> {
        let user: Option<User> = request.user().await?;
        let config = laravel::config();
        let clinic = config.section::<Clinic>().clone();
        let demo_mode = clinic.demo_mode;

        Ok(props! {
            name => config.app.name.clone(),
            status => request.session().ok().and_then(|session| session.get::<String>("status")),
            auth => json!({ "user": user }),
            clinic => json!({
                "name": clinic.name,
                "legal_name": clinic.legal_name,
                "street": clinic.street,
                "city": clinic.city,
                "state": clinic.state,
                "zip": clinic.zip,
                "phone": clinic.phone,
                "email": clinic.email,
                "timezone": clinic.timezone,
                "tagline": clinic.tagline,
            }),
            demoMode => demo_mode,
            demoAdmin => if demo_mode {
                json!({ "email": clinic.demo_admin_email, "password": clinic.demo_admin_password })
            } else {
                serde_json::Value::Null
            },
        })
    }

    fn error_page(&self) -> Option<&str> {
        Some("Error")
    }
}
