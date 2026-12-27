use laravel::http::{Next, Request, Response, header, middleware};

/// Defense-in-depth response headers layered on top of the framework's global
/// `SecurityHeaders` (which already sets `X-Frame-Options` and
/// `X-Content-Type-Options` on every response). Values stay as strict as the
/// compiled Inertia/Vite asset pipeline allows; a response that already carries
/// a header keeps its own value.
#[middleware]
pub async fn hardened_headers(request: Request, next: Next) -> Response {
    let mut response = next.run(request).await;

    let headers = response.headers_mut();

    headers
        .entry(header::CONTENT_SECURITY_POLICY)
        .or_insert(header::HeaderValue::from_static(
            "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; \
             img-src 'self' data:; font-src 'self' data:; connect-src 'self'; frame-ancestors 'self'; \
             base-uri 'self'; form-action 'self'",
        ));
    headers
        .entry(header::REFERRER_POLICY)
        .or_insert(header::HeaderValue::from_static("strict-origin-when-cross-origin"));
    headers
        .entry(header::HeaderName::from_static("permissions-policy"))
        .or_insert(header::HeaderValue::from_static(
            "camera=(), microphone=(), geolocation=()",
        ));

    response
}
