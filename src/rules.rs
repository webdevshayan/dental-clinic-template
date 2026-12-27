use laravel::validation::{Field, RuleError, ValidationRule};

/// A permissive North-American phone number: digits, spaces, parentheses,
/// dashes, dots, and a leading `+`, 7–20 characters. Blocks everything that is
/// clearly not a phone number (scripts, HTML, control characters) without
/// rejecting valid formats people actually type.
pub struct UsPhone;

impl ValidationRule for UsPhone {
    async fn validate(&self, field: &Field<'_>) -> Result<(), RuleError> {
        let Some(value) = field.value.and_then(|value| value.as_str()) else {
            return Ok(());
        };

        let digits = value.chars().filter(|c| c.is_ascii_digit()).count();

        let allowed = value
            .chars()
            .all(|c| c.is_ascii_digit() || matches!(c, '+' | '(' | ')' | '-' | '.' | ' '));

        if (7..=15).contains(&digits) && allowed {
            Ok(())
        } else {
            Err(field.reject("The :attribute field must be a valid phone number."))
        }
    }
}
