use laravel::prelude::*;

#[laravel::input]
pub struct ClientEvent {
    pub name: String,
    #[serde(default)]
    pub payload: serde_json::Value,
}

/// Client analytics beacon: events are logged (structured) so server-side
/// reporting can join the client event stream. No persistence is needed for the
/// demo, and no personal data is sent beyond what forms already collect.
pub async fn store(request: Request) -> laravel::Result<StatusCode> {
    let event: ClientEvent = request.json().unwrap_or(ClientEvent {
        name: "unknown".into(),
        payload: serde_json::Value::Null,
    });

    tracing::info!(event = %event.name, payload = %event.payload, "analytics event");

    Ok(StatusCode::NO_CONTENT)
}
