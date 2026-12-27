use laravel::db::seeder;
use laravel::model::create;

use crate::models::Dentist;

#[seeder]
pub async fn dentists() -> laravel::Result<()> {
    let rows: [(&str, &str, &str, Vec<String>, i64); 3] = [
        (
            "Dr. Sarah Mitchell",
            "DMD, FAGD",
            "Dr. Mitchell has practiced family dentistry for over fifteen years and is known for a calm, explanation-first chair manner. She completed a general practice residency after dental school, holds Fellow status in the Academy of General Dentistry, and sees patients of every age — from a child's first visit to complex full-mouth treatment planning. Outside the office she volunteers with community dental screening events.",
            Vec::from(["Family dentistry", "Preventive care", "Cosmetic dentistry"])
                .into_iter()
                .map(String::from)
                .collect::<Vec<String>>(),
            1,
        ),
        (
            "Dr. James Okafor",
            "DDS",
            "Dr. Okafor focuses on restorative and emergency dentistry: root canals, crowns, fillings, and getting patients out of pain fast. Patients describe him as direct, thorough, and unhurried when it matters. He keeps the schedule open for same-day emergency visits every working day and is the provider most often thanked in our reviews for toothache relief.",
            Vec::from(["Restorative dentistry", "Emergency care", "Root canal therapy"])
                .into_iter()
                .map(String::from)
                .collect::<Vec<String>>(),
            2,
        ),
        (
            "Dr. Emily Chen",
            "DDS, MSD",
            "Dr. Chen leads our pediatric program. She completed specialty training in pediatric dentistry and builds visits around making kids feel safe — tell-show-do, gentle language, and a prize drawer that has achieved legendary status. She works closely with parents on prevention: brushing routines, diet, and honest answers about fluoride and sealants.",
            Vec::from(["Pediatric dentistry", "Early prevention", "Special-needs care"])
                .into_iter()
                .map(String::from)
                .collect::<Vec<String>>(),
            3,
        ),
    ];

    for (name, credentials, bio, specialties, order) in rows {
        Dentist::update_or_create(
            Dentist::name.eq(name),
            create!(Dentist {
                credentials,
                bio,
                specialties,
                sort_order: order,
                ..
            }),
        )
        .await?;
    }

    Ok(())
}
