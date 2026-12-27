use laravel::config::Section;

/// No-show guard reminder settings. The dispatch window and the key that signs
/// patient confirm/cancel links both live here so deployments can tune them
/// without touching code.
#[derive(Clone, Section)]
pub struct Reminders {
    /// Appointments starting within this many hours are reminded on dispatch.
    #[env("REMINDER_HOURS", default = 24)]
    pub hours: i64,

    /// HMAC-SHA256 signing key for reminder confirm/cancel links. Set a real
    /// secret in production; the default only exists for local development.
    #[env("REMINDER_SIGNING_KEY", default = "dev-only-reminder-signing-key-change-me")]
    pub signing_key: String,
}
