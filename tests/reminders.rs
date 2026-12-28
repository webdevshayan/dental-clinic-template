use laravel::testing::prelude::*;
use laravel::time::{Timestamp, ToSpan};

use app::actions::reminders;
use app::models::{Appointment, AppointmentFactory, AppointmentStatus, Service, User};
use app::sms::LogSmsSender;

/// Reminders are pure clock math around `now`, so tests book slots relative to
/// now rather than around clinic hours.
fn slot_in(hours: i64) -> laravel::Result<Timestamp> {
    Ok(laravel::now().plus(hours.hours()).timestamp())
}

/// A confirmed appointment `hours` from now whose texts go to `phone`.
fn appointment_at(service: &Service, phone: &str, hours: i64) -> laravel::Result<AppointmentFactory> {
    let phone = phone.to_string();

    Ok(Appointment::factory()
        .for_service(service)
        .at(slot_in(hours)?)
        .state(move |appointment, _| appointment.patient_phone(&phone)))
}

#[laravel::test]
async fn dispatch_sends_one_reminder_per_due_confirmed_appointment(_app: Application) -> laravel::Result<()> {
    let service = Service::factory().create().await?;
    let first = appointment_at(&service, "(512) 555-0401", 2)?.create().await?;
    let second = appointment_at(&service, "(512) 555-0402", 20)?.create().await?;
    appointment_at(&service, "(512) 555-0403", 3)?
        .cancelled()
        .create()
        .await?;
    appointment_at(&service, "(512) 555-0404", 3)?
        .completed()
        .create()
        .await?;

    let report = reminders::dispatch().await?;

    assert_eq!(report.due, 2, "only confirmed appointments inside the window are due");
    assert_eq!(report.sent, 2, "every due appointment is reminded exactly once");
    assert_eq!(report.failed, 0);

    for phone in ["(512) 555-0401", "(512) 555-0402"] {
        let sent = LogSmsSender::sent_to(phone);

        assert_eq!(sent.len(), 1, "each due patient gets exactly one text to {phone}");
        assert!(
            sent[0].body.contains("Confirm:") && sent[0].body.contains("Cancel:"),
            "the reminder must carry a confirm and a cancel link"
        );
        assert!(sent[0].body.contains(&service.name), "the reminder names the service");
    }

    let mut first = first;
    let mut second = second;
    first.refresh().await?;
    second.refresh().await?;

    assert!(
        first.reminder_sent_at.is_some(),
        "a sent reminder is stamped on the appointment"
    );
    assert!(second.reminder_sent_at.is_some());

    Ok(())
}

#[laravel::test]
async fn dispatch_skips_cancelled_past_and_out_of_window_appointments(_app: Application) -> laravel::Result<()> {
    let service = Service::factory().create().await?;
    appointment_at(&service, "(512) 555-0411", 3)?
        .cancelled()
        .create()
        .await?;
    appointment_at(&service, "(512) 555-0412", -2)?.create().await?;
    appointment_at(&service, "(512) 555-0413", 30)?.create().await?;

    let report = reminders::dispatch().await?;

    assert_eq!(
        report.due, 0,
        "cancelled, past, and beyond-window appointments are not due"
    );
    assert_eq!(report.sent, 0);

    for phone in ["(512) 555-0411", "(512) 555-0412", "(512) 555-0413"] {
        assert!(
            LogSmsSender::sent_to(phone).is_empty(),
            "no reminder text goes to {phone}"
        );
    }

    Ok(())
}

#[laravel::test]
async fn dispatch_does_not_resend_to_reminded_appointments(_app: Application) -> laravel::Result<()> {
    let service = Service::factory().create().await?;
    appointment_at(&service, "(512) 555-0421", 4)?.create().await?;

    let first_run = reminders::dispatch().await?;
    assert_eq!(first_run.sent, 1);

    let second_run = reminders::dispatch().await?;

    assert_eq!(second_run.due, 0, "a reminded appointment leaves the due set");
    assert_eq!(second_run.sent, 0, "reminders never send twice");
    assert_eq!(LogSmsSender::sent_to("(512) 555-0421").len(), 1);

    Ok(())
}

#[laravel::test]
async fn the_admin_endpoint_dispatches_reminders_for_staff(app: Application) -> laravel::Result<()> {
    let service = Service::factory().create().await?;
    appointment_at(&service, "(512) 555-0431", 5)?.create().await?;
    let user = User::factory().staff().create().await?;

    // A JSON API client (Accept: application/json) gets a 401 challenge; a
    // browser-like request would be sent to the login page instead.
    app.post("/api/reminders/dispatch")
        .header("accept", "application/json")
        .await
        .assert_unauthorized();

    app.post("/api/reminders/dispatch")
        .header("accept", "application/json")
        .acting_as(&user)
        .await
        .assert_ok()
        .assert_json(json!({ "due": 1, "sent": 1, "failed": 0 }));

    assert_eq!(LogSmsSender::sent_to("(512) 555-0431").len(), 1);

    Ok(())
}

#[laravel::test]
async fn a_valid_token_confirms_the_visit(app: Application) -> laravel::Result<()> {
    let service = Service::factory().create().await?;
    let appointment = appointment_at(&service, "(512) 555-0441", 6)?.create().await?;
    let token = reminders::token_for(appointment.id);

    app.get(format!("/reminders/{}/{}/confirm", appointment.id, token))
        .await
        .assert_ok()
        .assert_inertia()
        .component("Reminders/Result")
        .equals("result.outcome", "confirmed")
        .equals("result.patient_name", appointment.patient_name.clone());

    let mut appointment = appointment;
    appointment.refresh().await?;

    assert_eq!(appointment.status, AppointmentStatus::Confirmed);

    Ok(())
}

#[laravel::test]
async fn a_garbage_token_is_rejected(app: Application) -> laravel::Result<()> {
    let service = Service::factory().create().await?;
    let appointment = appointment_at(&service, "(512) 555-0451", 6)?.create().await?;

    app.get(format!("/reminders/{}/not-a-signature/confirm", appointment.id))
        .await
        .assert_forbidden();

    app.get(format!(
        "/reminders/{}/{}/cancel",
        appointment.id,
        reminders::token_for(appointment.id + 1)
    ))
    .await
    .assert_forbidden();

    let mut appointment = appointment;
    appointment.refresh().await?;

    assert_eq!(
        appointment.status,
        AppointmentStatus::Confirmed,
        "a rejected link changes nothing"
    );

    Ok(())
}

#[laravel::test]
async fn a_valid_token_cancels_and_frees_the_slot(app: Application) -> laravel::Result<()> {
    let service = Service::factory().create().await?;
    let slot = slot_in(6)?;
    let appointment = appointment_at(&service, "(512) 555-0461", 6)?.at(slot).create().await?;
    let token = reminders::token_for(appointment.id);

    app.get(format!("/reminders/{}/{}/cancel", appointment.id, token))
        .await
        .assert_ok()
        .assert_inertia()
        .component("Reminders/Result")
        .equals("result.outcome", "cancelled");

    let mut appointment = appointment;
    appointment.refresh().await?;

    assert_eq!(appointment.status, AppointmentStatus::Cancelled);
    assert!(
        !appointment.status.holds_slot(),
        "a cancelled appointment frees its slot"
    );

    let held = Appointment::query().filter(Appointment::at_slot(slot)).count().await?;

    assert_eq!(held, 0, "another patient can claim the freed slot");

    Ok(())
}

#[laravel::test]
async fn links_for_a_cancelled_visit_change_nothing(app: Application) -> laravel::Result<()> {
    let service = Service::factory().create().await?;
    let appointment = appointment_at(&service, "(512) 555-0471", 6)?
        .cancelled()
        .create()
        .await?;
    let token = reminders::token_for(appointment.id);

    app.get(format!("/reminders/{}/{}/cancel", appointment.id, token))
        .await
        .assert_ok()
        .assert_inertia()
        .component("Reminders/Result")
        .equals("result.outcome", "already_cancelled");

    app.get(format!("/reminders/{}/{}/confirm", appointment.id, token))
        .await
        .assert_ok()
        .assert_inertia()
        .component("Reminders/Result")
        .equals("result.outcome", "already_cancelled");

    Ok(())
}
