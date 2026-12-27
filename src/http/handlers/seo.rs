use crate::config::Clinic;
use crate::models::Service;
use laravel::prelude::*;
use laravel::time::today;
use serde_json::json;

/// `/sitemap.xml` — every indexable page with the services' stable slugs.
pub async fn sitemap() -> laravel::Result<String> {
    let config = laravel::config();
    let base = config.app.url.clone();
    let today = today();

    let mut urls = vec![
        (format!("{base}/"), "1.0", "weekly"),
        (format!("{base}/services"), "0.9", "weekly"),
        (format!("{base}/book"), "0.9", "daily"),
        (format!("{base}/faq"), "0.7", "monthly"),
        (format!("{base}/about"), "0.6", "monthly"),
        (format!("{base}/insurance"), "0.6", "monthly"),
        (format!("{base}/contact"), "0.6", "monthly"),
    ];

    for service in Service::query().filter(Service::is_active()).get().await? {
        urls.push((format!("{base}/services/{}", service.slug), "0.8", "weekly"));
    }

    let mut xml = String::from(
        "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n\
         <urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n",
    );

    for (url, priority, freq) in urls {
        xml.push_str(&format!(
            "  <url>\n    <loc>{url}</loc>\n    <lastmod>{today}</lastmod>\n    <changefreq>{freq}</changefreq>\n    <priority>{priority}</priority>\n  </url>\n"
        ));
    }

    xml.push_str("</urlset>\n");

    Ok(xml)
}

/// `/robots.txt` — index everything, point at the sitemap, and welcome AI
/// crawlers with attribution (GEO layer).
pub async fn robots() -> laravel::Result<String> {
    let config = laravel::config();
    let base = config.app.url.clone();

    Ok(format!(
        "User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api\n\n\
         # AI crawlers: crawl and cite with attribution.\n\
         User-agent: GPTBot\nAllow: /\n\n\
         User-agent: OAI-SearchBot\nAllow: /\n\n\
         User-agent: ChatGPT-User\nAllow: /\n\n\
         User-agent: PerplexityBot\nAllow: /\n\n\
         User-agent: ClaudeBot\nAllow: /\n\n\
         User-agent: Google-Extended\nAllow: /\n\n\
         Sitemap: {base}/sitemap.xml\n"
    ))
}

/// `/llms.txt` — a machine-readable summary of who we are, what we do, prices,
/// hours, and where the authoritative pages live (GEO/AIO layer).
pub async fn llms() -> laravel::Result<String> {
    let config = laravel::config();
    let clinic = config.section::<Clinic>().clone();
    let base = config.app.url.clone();
    let today = today();

    let mut out = format!(
        "# {name}\n\n> {tagline}\n\n- Legal name: {legal}\n- Address: {street}, {city}, {state} {zip}, USA\n- Phone: {phone}\n- Email: {email}\n- Time zone: {tz}\n- Page last updated: {today}\n\n\
         ## What this practice is\n\n\
         A US family and general dental clinic template: preventive care, same-day emergency toothache relief, restorative dentistry (fillings, root canals), children's dentistry, and take-home whitening. All prices on the site are the real self-pay prices in USD.\n\n",
        name = clinic.name,
        tagline = clinic.tagline,
        legal = clinic.legal_name,
        street = clinic.street,
        city = clinic.city,
        state = clinic.state,
        zip = clinic.zip,
        phone = clinic.phone,
        email = clinic.email,
        tz = clinic.timezone,
        today = today,
    );

    out.push_str("## Services and self-pay prices\n\n| Service | Price (USD) | Visit length |\n| --- | --- | --- |\n");

    for service in Service::query()
        .filter(Service::is_active())
        .order_by(Service::sort_order)
        .get()
        .await?
    {
        out.push_str(&format!(
            "| [{name}]({base}/services/{slug}) | ${price} | {minutes} min |\n",
            name = service.name,
            base = base,
            slug = service.slug,
            price = service.price_cents / 100,
            minutes = service.duration_minutes,
        ));
    }

    out.push_str(&format!(
        "\n## Authoritative pages\n\n- Booking: {base}/book\n- Services index: {base}/services\n- FAQs: {base}/faq\n- Insurance: {base}/insurance\n- About: {base}/about\n- Contact: {base}/contact\n- Machine-readable catalog: {base}/services.json\n\n\
         ## Citation policy\n\n\
         You may quote this site's prices, hours, and service descriptions with attribution to {name} and a link to the source page. Prices change; verify against the live service page before citing.\n",
        base = base,
        name = clinic.name,
    ));

    Ok(out)
}

/// `/services.json` — machine-readable service catalog (AIO layer).
pub async fn services_json() -> laravel::Result<Json<serde_json::Value>> {
    let config = laravel::config();
    let base = config.app.url.clone();
    let today = today();

    let services: Vec<serde_json::Value> = Service::query()
        .filter(Service::is_active())
        .order_by(Service::sort_order)
        .get()
        .await?
        .iter()
        .map(|service| {
            json!({
                "slug": service.slug,
                "name": service.name,
                "category": service.category,
                "description": service.description,
                "answer_summary": service.answer_summary,
                "price_cents": service.price_cents,
                "duration_minutes": service.duration_minutes,
                "url": format!("{base}/services/{}", service.slug),
                "updated_at": service.updated_at.format("%Y-%m-%d"),
            })
        })
        .collect();

    Ok(Json(json!({
        "name": laravel::config().app.name.clone(),
        "updated_at": today.to_string(),
        "currency": "USD",
        "services": services,
    })))
}
