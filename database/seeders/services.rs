use laravel::db::seeder;
use laravel::model::create;

use crate::models::{Service, ServiceCategory};

#[seeder]
pub async fn services() -> laravel::Result<()> {
    let rows = [
        (
            "new-patient-exam-xrays",
            "New Patient Exam & X-Rays",
            "A comprehensive first visit for new patients: a full oral exam, digital X-rays, gum health check, oral cancer screening, and a personalized treatment plan. Includes time to answer every question about your dental health.",
            ServiceCategory::Routine,
            9_900,
            60,
            true,
            "Your first visit includes a full oral exam, digital X-rays, a gum health check, and a personalized treatment plan. It takes about 60 minutes and ends with a clear, pressure-free explanation of anything we find.",
            1,
        ),
        (
            "routine-exam-cleaning",
            "Routine Exam & Cleaning",
            "A professional cleaning by our hygienist to remove plaque and tartar, followed by a dentist exam and polish. The standard twice-a-year visit that keeps small problems small.",
            ServiceCategory::Routine,
            12_000,
            45,
            false,
            "A routine visit pairs a professional cleaning with a dentist exam. Most patients are in and out in 45 minutes, twice a year, and it is the single easiest way to avoid costlier dental work later.",
            2,
        ),
        (
            "deep-cleaning",
            "Deep Cleaning (Scaling & Root Planing)",
            "A therapeutic deep cleaning for gum disease: careful scaling below the gumline and root planing to help gums reattach and heal. Usually split across two visits for comfort.",
            ServiceCategory::Routine,
            24_000,
            90,
            false,
            "Deep cleaning treats early gum disease by cleaning below the gumline and smoothing tooth roots. It is typically done over two visits with numbing gel, and most patients describe it as uncomfortable rather than painful.",
            3,
        ),
        (
            "toothache-emergency-exam",
            "Toothache / Emergency Exam",
            "Same-day evaluation for dental pain, swelling, or a broken tooth. We diagnose the problem, stop the worst of the pain, and give you clear options — no treatment pressure.",
            ServiceCategory::Emergency,
            8_900,
            30,
            false,
            "For a toothache, swelling, or a broken tooth, we hold same-day slots every working day. The 30-minute exam finds the cause, starts pain relief, and leaves you with clear options and pricing before anything else happens.",
            4,
        ),
        (
            "emergency-toothache-relief",
            "Emergency Toothache Relief",
            "Immediate treatment to stop dental pain: temporary fillings, lost-filling or crown repair, antibiotics where needed, or extraction of a non-restorable tooth when that is the fastest relief.",
            ServiceCategory::Emergency,
            15_000,
            45,
            false,
            "Emergency relief treatment aims to stop the pain in a single visit — a temporary filling, a lost crown repair, or medication as needed. If a tooth cannot be saved, the dentist explains extraction options before doing anything.",
            5,
        ),
        (
            "dental-fillings",
            "Dental Fillings",
            "Tooth-colored composite fillings for cavities and small fractures. Matched to your natural tooth shade, placed in one visit, and finished to feel like your own tooth.",
            ServiceCategory::Restorative,
            18_500,
            60,
            false,
            "Composite fillings repair cavities with tooth-colored material in a single visit. The tooth is numbed first, the decay is removed, and the filling is shaped and polished so it feels natural when you bite.",
            6,
        ),
        (
            "root-canal-therapy",
            "Root Canal Therapy",
            "Treatment for an infected or badly decayed tooth: the infected pulp is removed, the canals are cleaned and sealed, and the tooth is saved rather than extracted. Usually completed in one to two visits.",
            ServiceCategory::Restorative,
            85_000,
            90,
            false,
            "A root canal removes infected tissue inside a tooth, cleans and seals the canals, and saves the tooth. With modern numbing it feels similar to a long filling appointment, and it relieves the pain that brought you in.",
            7,
        ),
        (
            "root-canal-consult",
            "Root Canal Consult",
            "A focused evaluation to determine whether a tooth needs a root canal, a filling, or an extraction — with digital imaging and a plain-English explanation of the options and costs.",
            ServiceCategory::Restorative,
            7_500,
            30,
            false,
            "A root canal consult answers one question: what does this tooth actually need? Digital images plus an exam determine whether a root canal, filling, or extraction is the right call, and you get pricing for each option.",
            8,
        ),
        (
            "pediatric-dental-visit",
            "Pediatric Dental Visit",
            "A gentle checkup and cleaning for children ages 1–12, with fluoride varnish, brushing coaching for parents, and a prize at the end. First visits focus on making the dentist feel normal.",
            ServiceCategory::Pediatric,
            7_900,
            40,
            false,
            "Children's visits are short, gentle, and positive: a soft cleaning, fluoride varnish, a growth check, and coaching for parents. First visits are deliberately easy so kids leave thinking the dentist is a normal, friendly place.",
            9,
        ),
        (
            "teeth-whitening",
            "Take-Home Whitening Kit",
            "Custom-fitted whitening trays with professional-grade gel for at-home use. Noticeably whiter teeth in one to two weeks, with far less sensitivity than one-hour in-office systems.",
            ServiceCategory::Cosmetic,
            35_000,
            45,
            false,
            "The take-home whitening kit uses custom trays and professional gel for one to two weeks. It whitens more gradually than in-office systems, which means less sensitivity and a more even result.",
            10,
        ),
    ];

    for (slug, name, description, category, price, minutes, new_only, summary, order) in rows {
        Service::update_or_create(
            Service::slug.eq(slug),
            create!(Service {
                name,
                description,
                category,
                price_cents: price,
                duration_minutes: minutes,
                new_patient_only: new_only,
                answer_summary: summary,
                sort_order: order,
                ..
            }),
        )
        .await?;
    }

    Ok(())
}
