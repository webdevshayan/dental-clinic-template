use std::future::Future;
use std::pin::Pin;
use std::sync::Mutex;

use crate::config::Sms as SmsConfig;

/// Sends one text message to one phone number.
///
/// The no-show guard talks to this abstraction only, so reminder dispatch works
/// the same whether the deployment sends through Twilio or just logs.
pub trait SmsSender: Send + Sync {
    /// Send `body` to `to` (E.164). Fails when the provider rejects the message.
    fn send<'a>(&'a self, to: &'a str, body: &'a str)
    -> Pin<Box<dyn Future<Output = laravel::Result<()>> + Send + 'a>>;
}

/// A text message the logging driver "sent", recorded so tests can assert on
/// reminders without secrets or a provider account.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct SentMessage {
    pub to: String,
    pub body: String,
}

static SENT: Mutex<Vec<SentMessage>> = Mutex::new(Vec::new());

/// The default driver: writes every message to the log and records it.
///
/// Tests read [`LogSmsSender::sent`] instead of scraping log output, and a
/// deployment without Twilio credentials gets a safe no-op that still shows
/// every reminder it would have sent.
pub struct LogSmsSender;

impl LogSmsSender {
    /// The messages this driver sent, oldest first.
    pub fn sent() -> Vec<SentMessage> {
        SENT.lock().expect("SMS records lock").clone()
    }

    /// The messages this driver sent to `phone`, oldest first.
    pub fn sent_to(phone: &str) -> Vec<SentMessage> {
        Self::sent().into_iter().filter(|sent| sent.to == phone).collect()
    }
}

impl SmsSender for LogSmsSender {
    fn send<'a>(
        &'a self,
        to: &'a str,
        body: &'a str,
    ) -> Pin<Box<dyn Future<Output = laravel::Result<()>> + Send + 'a>> {
        Box::pin(async move {
            SENT.lock().expect("SMS records lock").push(SentMessage {
                to: to.to_string(),
                body: body.to_string(),
            });
            tracing::info!(to = to, body = body, "SMS logged");

            Ok(())
        })
    }
}

/// Sends messages through Twilio's `POST /v2/Accounts/{sid}/Messages.json`
/// endpoint, authenticated with the account SID and auth token.
pub struct TwilioSender {
    account_sid: String,
    auth_token: String,
    from: String,
}

impl TwilioSender {
    /// The sender built from configured credentials, or `None` when any of
    /// `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, or `TWILIO_FROM_NUMBER` is
    /// missing.
    pub fn from_config() -> Option<Self> {
        let sms = laravel::config().section::<SmsConfig>().clone();

        Some(Self {
            account_sid: sms.twilio_account_sid?,
            auth_token: sms.twilio_auth_token?,
            from: sms.twilio_from_number?,
        })
    }
}

impl SmsSender for TwilioSender {
    fn send<'a>(
        &'a self,
        to: &'a str,
        body: &'a str,
    ) -> Pin<Box<dyn Future<Output = laravel::Result<()>> + Send + 'a>> {
        Box::pin(async move {
            let url = format!(
                "https://api.twilio.com/2010-04-01/Accounts/{}/Messages.json",
                self.account_sid
            );
            let response = laravel::http::client::post(url)
                .basic_auth(&self.account_sid, &self.auth_token)
                .form([("From", self.from.as_str()), ("To", to), ("Body", body)])
                .send()
                .await?;

            if !response.successful() {
                return Err(laravel::Error::msg(format!(
                    "Twilio rejected the message to {to}: {}",
                    response.status()
                )));
            }

            Ok(())
        })
    }
}

/// The sender the current configuration selects: Twilio when every credential
/// is set, otherwise the logging driver.
pub fn sender() -> Box<dyn SmsSender> {
    match TwilioSender::from_config() {
        Some(sender) => Box::new(sender),
        None => Box::new(LogSmsSender),
    }
}
