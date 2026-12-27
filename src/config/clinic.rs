use laravel::config::Section;

/// Central brand facts for the clinic. Every page, schema graph, sitemap, and
/// machine-readable asset reads its facts from here so entities stay consistent
/// across metadata, JSON-LD, visible copy, and feeds (AIO/GEO entity consistency).
///
/// This is a demo template: the values are sample data for a fictional US family
/// dental practice, overridable per deployment via environment variables.
#[derive(Clone, Section)]
pub struct Clinic {
    /// Practice display name.
    #[env("CLINIC_NAME", default = "Bright Smiles Family Dentistry")]
    pub name: String,

    /// Short legal/brand name used in schema and citations.
    #[env("CLINIC_LEGAL_NAME", default = "Bright Smiles Family Dentistry PLLC")]
    pub legal_name: String,

    /// Street address.
    #[env("CLINIC_STREET", default = "4820 S Lamar Blvd")]
    pub street: String,

    /// City.
    #[env("CLINIC_CITY", default = "Austin")]
    pub city: String,

    /// Two-letter state code.
    #[env("CLINIC_STATE", default = "TX")]
    pub state: String,

    /// ZIP code.
    #[env("CLINIC_ZIP", default = "78745")]
    pub zip: String,

    /// Public phone number.
    #[env("CLINIC_PHONE", default = "+1-512-555-0148")]
    pub phone: String,

    /// Contact email.
    #[env("CLINIC_EMAIL", default = "hello@brightsmiles.example")]
    pub email: String,

    /// IANA time zone for clinic hours and slot math.
    #[env("CLINIC_TIMEZONE", default = "America/Chicago")]
    pub timezone: String,

    /// Geo latitude for LocalBusiness schema.
    #[env("CLINIC_LAT", default = 30.2239)]
    pub latitude: f64,

    /// Geo longitude for LocalBusiness schema.
    #[env("CLINIC_LNG", default = -97.7963)]
    pub longitude: f64,

    /// Tagline used in the hero and metadata.
    #[env(
        "CLINIC_TAGLINE",
        default = "Gentle, modern dental care for every smile in your family"
    )]
    pub tagline: String,

    /// Demo admin login email (seeded intentionally; demo-only).
    #[env("DEMO_ADMIN_EMAIL", default = "admin@brightsmiles.example")]
    pub demo_admin_email: String,

    /// Demo admin password (seeded intentionally; demo-only).
    #[env("DEMO_ADMIN_PASSWORD", default = "demo-admin-2026")]
    pub demo_admin_password: String,

    /// Whether demo-mode guardrails are active.
    #[env("DEMO_MODE", default = false)]
    pub demo_mode: bool,
}

impl Clinic {
    /// "Austin, TX 78745" style locality line.
    pub fn locality(&self) -> String {
        format!("{}, {} {}", self.city, self.state, self.zip)
    }

    /// Full street address on one line.
    pub fn full_address(&self) -> String {
        format!("{}, {}", self.street, self.locality())
    }
}
