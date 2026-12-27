use laravel::config::Section;

/// Outbound SMS credentials for the no-show guard's Twilio driver. When every
/// field is set the app sends reminder texts through Twilio; otherwise it falls
/// back to the logging driver, which sends nothing.
#[derive(Debug, Clone, Section)]
pub struct Sms {
    /// Twilio account SID.
    #[env("TWILIO_ACCOUNT_SID")]
    pub twilio_account_sid: Option<String>,

    /// Twilio auth token (kept out of logs and responses).
    #[env("TWILIO_AUTH_TOKEN")]
    pub twilio_auth_token: Option<String>,

    /// Twilio phone number or messaging service sender the texts go out from.
    #[env("TWILIO_FROM_NUMBER")]
    pub twilio_from_number: Option<String>,
}
