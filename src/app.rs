use laravel::foundation::ApplicationBuilder;
use laravel::{Application, inertia, model};

use crate::http::middleware::{HandleInertiaRequests, example_middleware, hardened_headers};
use crate::models::User;
use crate::routes;

laravel::db::migrations!(fn migrations = "database/migrations");

pub fn configure() -> ApplicationBuilder {
    Application::configure()
        .with_migrations(migrations())
        .with_schema(laravel::db::schema!("database/schema"))
        .with_head(|head, config| {
            let name = &config.app.name;

            head.defaults(
                laravel::head::Head::new()
                    .title(name)
                    .title_template(format!("%s · {name}"))
                    .canonical()
                    .og_site_name(name)
                    .twitter_card(laravel::head::TwitterCard::SummaryLargeImage),
            );
            head.errors(laravel::head::Head::new().robots([laravel::head::Robots::NoIndex]));
        })
        .with_auth(|auth, _| {
            auth.session::<model::Users<User>>();
        })
        .with_routing(|routing, _| {
            routing
                .web(routes::web::routes)
                .api(routes::api::routes)
                .channels(routes::channels::routes)
                .health("/up");
        })
        .with_middleware(|middleware, _| {
            middleware.append(hardened_headers);

            middleware.web(|web| {
                web.append(inertia::middleware(HandleInertiaRequests))
                    .append(example_middleware);
            });
        })
}

pub fn create() -> Application {
    configure().create()
}
