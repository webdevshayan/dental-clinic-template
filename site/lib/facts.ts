/**
 * Central brand facts for the clinic. Every page, schema graph, sitemap, and
 * machine-readable asset reads its facts from here so entities stay consistent
 * across metadata, JSON-LD, visible copy, and feeds (AIO/GEO entity
 * consistency). Mirrors the Rust app's `src/config/clinic.rs`.
 */
export const CLINIC = {
    name: 'Bright Smiles Family Dentistry',
    legalName: 'Bright Smiles Family Dentistry PLLC',
    street: '4820 S Lamar Blvd',
    city: 'Austin',
    state: 'TX',
    zip: '78745',
    phone: '+1-512-555-0148',
    email: 'hello@brightsmiles.example',
    timezone: 'America/Chicago',
    latitude: 30.2239,
    longitude: -97.7963,
    tagline: 'Gentle, modern dental care for every smile in your family',
} as const;

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://dental-clinic-template.vercel.app';

export const DEMO_ADMIN = {
    email: process.env.DEMO_ADMIN_EMAIL ?? 'admin@brightsmiles.example',
    password: process.env.DEMO_ADMIN_PASSWORD ?? 'demo-admin-2026',
} as const;

export const DEMO_MODE = (process.env.DEMO_MODE ?? 'true') !== 'false';

export const INSURANCE_BADGES = [
    'Delta Dental',
    'Cigna',
    'Aetna',
    'MetLife',
    'Guardian',
    'Blue Cross Blue Shield',
    'UnitedHealthcare',
    'Self-pay welcome',
] as const;

export const FAQS: [string, string][] = [
    [
        'Do you take my insurance?',
        'We are in-network with most major PPO plans including Delta Dental, Cigna, Aetna, MetLife, Guardian, and Blue Cross Blue Shield. Bring your card to your first visit and we will verify your benefits before treatment, so there are no surprises. No insurance? Our self-pay prices are listed openly on every service page.',
    ],
    [
        'How much does a cleaning cost without insurance?',
        'A routine exam and cleaning is $120 self-pay. A first visit with X-rays is $99. Every price on this site is the real price you pay — we do not add surprise fees, and we will always tell you the cost before we start any treatment.',
    ],
    [
        'Can I be seen today for a toothache?',
        "Yes. We hold same-day emergency slots every working day for toothaches, swelling, and broken teeth. Book the 'Toothache / Emergency Exam' online for the fastest path, or call us and we will fit you in. The 30-minute exam finds the cause and starts pain relief.",
    ],
    [
        'What happens at a first visit?',
        'A first visit takes about an hour: digital X-rays, a gum health check, an oral cancer screening, and a thorough exam. You leave with a clear, plain-English explanation of anything we find and a written treatment plan with prices. Nothing happens without your say-so.',
    ],
    [
        'Do you treat children?',
        'Yes — Dr. Chen leads our pediatric program and sees children from age one up. First visits are deliberately short and friendly so kids leave thinking the dentist is a normal place, and parents get honest coaching on brushing, diet, fluoride, and sealants.',
    ],
    [
        'How often should I get a cleaning?',
        'Twice a year for most patients. Regular cleanings are the cheapest dental work you will ever buy: they catch problems while they are still small and cheap to fix. Patients with gum disease may need deep cleanings on a 3–4 month cycle instead.',
    ],
    [
        'What if I need to cancel or reschedule?',
        'Life happens. Call or email us at least 24 hours ahead and we will move your appointment with no fee. Repeated same-day no-shows may limit online booking so the slots stay available for patients who need them.',
    ],
    [
        'Is the dental X-ray safe?',
        'Modern digital X-rays use a fraction of the radiation of older film systems — a full set is comparable to a few days of normal background radiation. We only take the images your diagnosis actually needs, and we are happy to explain exactly why each one is taken.',
    ],
];

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const CATEGORIES = ['routine', 'emergency', 'restorative', 'pediatric', 'cosmetic'] as const;

export const CATEGORY_LABELS: Record<string, string> = {
    routine: 'Routine care',
    emergency: 'Emergency care',
    restorative: 'Restorative',
    pediatric: 'Pediatric',
    cosmetic: 'Cosmetic',
};

export interface ServiceSeed {
    slug: string;
    name: string;
    description: string;
    category: string;
    price_cents: number;
    duration_minutes: number;
    new_patient_only: boolean;
    answer_summary: string;
    sort_order: number;
}

export const SERVICES: ServiceSeed[] = [
    {
        slug: 'new-patient-exam-xrays',
        name: 'New Patient Exam & X-Rays',
        description:
            'A comprehensive first visit for new patients: a full oral exam, digital X-rays, gum health check, oral cancer screening, and a personalized treatment plan. Includes time to answer every question about your dental health.',
        category: 'routine',
        price_cents: 9900,
        duration_minutes: 60,
        new_patient_only: true,
        answer_summary:
            'Your first visit includes a full oral exam, digital X-rays, a gum health check, and a personalized treatment plan. It takes about 60 minutes and ends with a clear, pressure-free explanation of anything we find.',
        sort_order: 1,
    },
    {
        slug: 'routine-exam-cleaning',
        name: 'Routine Exam & Cleaning',
        description:
            'A professional cleaning by our hygienist to remove plaque and tartar, followed by a dentist exam and polish. The standard twice-a-year visit that keeps small problems small.',
        category: 'routine',
        price_cents: 12000,
        duration_minutes: 45,
        new_patient_only: false,
        answer_summary:
            'A routine visit pairs a professional cleaning with a dentist exam. Most patients are in and out in 45 minutes, twice a year, and it is the single easiest way to avoid costlier dental work later.',
        sort_order: 2,
    },
    {
        slug: 'deep-cleaning',
        name: 'Deep Cleaning (Scaling & Root Planing)',
        description:
            'A therapeutic deep cleaning for gum disease: careful scaling below the gumline and root planing to help gums reattach and heal. Usually split across two visits for comfort.',
        category: 'routine',
        price_cents: 24000,
        duration_minutes: 90,
        new_patient_only: false,
        answer_summary:
            'Deep cleaning treats early gum disease by cleaning below the gumline and smoothing tooth roots. It is typically done over two visits with numbing gel, and most patients describe it as uncomfortable rather than painful.',
        sort_order: 3,
    },
    {
        slug: 'toothache-emergency-exam',
        name: 'Toothache / Emergency Exam',
        description:
            'Same-day evaluation for dental pain, swelling, or a broken tooth. We diagnose the problem, stop the worst of the pain, and give you clear options — no treatment pressure.',
        category: 'emergency',
        price_cents: 8900,
        duration_minutes: 30,
        new_patient_only: false,
        answer_summary:
            'For a toothache, swelling, or a broken tooth, we hold same-day slots every working day. The 30-minute exam finds the cause, starts pain relief, and leaves you with clear options and pricing before anything else happens.',
        sort_order: 4,
    },
    {
        slug: 'emergency-toothache-relief',
        name: 'Emergency Toothache Relief',
        description:
            'Immediate treatment to stop dental pain: temporary fillings, lost-filling or crown repair, antibiotics where needed, or extraction of a non-restorable tooth when that is the fastest relief.',
        category: 'emergency',
        price_cents: 15000,
        duration_minutes: 45,
        new_patient_only: false,
        answer_summary:
            'Emergency relief treatment aims to stop the pain in a single visit — a temporary filling, a lost crown repair, or medication as needed. If a tooth cannot be saved, the dentist explains extraction options before doing anything.',
        sort_order: 5,
    },
    {
        slug: 'dental-fillings',
        name: 'Dental Fillings',
        description:
            'Tooth-colored composite fillings for cavities and small fractures. Matched to your natural tooth shade, placed in one visit, and finished to feel like your own tooth.',
        category: 'restorative',
        price_cents: 18500,
        duration_minutes: 60,
        new_patient_only: false,
        answer_summary:
            'Composite fillings repair cavities with tooth-colored material in a single visit. The tooth is numbed first, the decay is removed, and the filling is shaped and polished so it feels natural when you bite.',
        sort_order: 6,
    },
    {
        slug: 'root-canal-therapy',
        name: 'Root Canal Therapy',
        description:
            'Treatment for an infected or badly decayed tooth: the infected pulp is removed, the canals are cleaned and sealed, and the tooth is saved rather than extracted. Usually completed in one to two visits.',
        category: 'restorative',
        price_cents: 85000,
        duration_minutes: 90,
        new_patient_only: false,
        answer_summary:
            'A root canal removes infected tissue inside a tooth, cleans and seals the canals, and saves the tooth. With modern numbing it feels similar to a long filling appointment, and it relieves the pain that brought you in.',
        sort_order: 7,
    },
    {
        slug: 'root-canal-consult',
        name: 'Root Canal Consult',
        description:
            'A focused evaluation to determine whether a tooth needs a root canal, a filling, or an extraction — with digital imaging and a plain-English explanation of the options and costs.',
        category: 'restorative',
        price_cents: 7500,
        duration_minutes: 30,
        new_patient_only: false,
        answer_summary:
            'A root canal consult answers one question: what does this tooth actually need? Digital images plus an exam determine whether a root canal, filling, or extraction is the right call, and you get pricing for each option.',
        sort_order: 8,
    },
    {
        slug: 'pediatric-dental-visit',
        name: 'Pediatric Dental Visit',
        description:
            'A gentle checkup and cleaning for children ages 1–12, with fluoride varnish, brushing coaching for parents, and a prize at the end. First visits focus on making the dentist feel normal.',
        category: 'pediatric',
        price_cents: 7900,
        duration_minutes: 40,
        new_patient_only: false,
        answer_summary:
            "Children's visits are short, gentle, and positive: a soft cleaning, fluoride varnish, a growth check, and coaching for parents. First visits are deliberately easy so kids leave thinking the dentist is a normal, friendly place.",
        sort_order: 9,
    },
    {
        slug: 'teeth-whitening',
        name: 'Take-Home Whitening Kit',
        description:
            'Custom-fitted whitening trays with professional-grade gel for at-home use. Noticeably whiter teeth in one to two weeks, with far less sensitivity than one-hour in-office systems.',
        category: 'cosmetic',
        price_cents: 35000,
        duration_minutes: 45,
        new_patient_only: false,
        answer_summary:
            'The take-home whitening kit uses custom trays and professional gel for one to two weeks. It whitens more gradually than in-office systems, which means less sensitivity and a more even result.',
        sort_order: 10,
    },
];

export interface DentistSeed {
    name: string;
    credentials: string;
    bio: string;
    specialties: string[];
    sort_order: number;
}

export const DENTISTS: DentistSeed[] = [
    {
        name: 'Dr. Sarah Mitchell',
        credentials: 'DMD, FAGD',
        bio: "Dr. Mitchell has practiced family dentistry for over fifteen years and is known for a calm, explanation-first chair manner. She completed a general practice residency after dental school, holds Fellow status in the Academy of General Dentistry, and sees patients of every age — from a child's first visit to complex full-mouth treatment planning. Outside the office she volunteers with community dental screening events.",
        specialties: ['Family dentistry', 'Preventive care', 'Cosmetic dentistry'],
        sort_order: 1,
    },
    {
        name: 'Dr. James Okafor',
        credentials: 'DDS',
        bio: 'Dr. Okafor focuses on restorative and emergency dentistry: root canals, crowns, fillings, and getting patients out of pain fast. Patients describe him as direct, thorough, and unhurried when it matters. He keeps the schedule open for same-day emergency visits every working day and is the provider most often thanked in our reviews for toothache relief.',
        specialties: ['Restorative dentistry', 'Emergency care', 'Root canal therapy'],
        sort_order: 2,
    },
    {
        name: 'Dr. Emily Chen',
        credentials: 'DDS, MSD',
        bio: 'Dr. Chen leads our pediatric program. She completed specialty training in pediatric dentistry and builds visits around making kids feel safe — tell-show-do, gentle language, and a prize drawer that has achieved legendary status. She works closely with parents on prevention: brushing routines, diet, and honest answers about fluoride and sealants.',
        specialties: ['Pediatric dentistry', 'Early prevention', 'Special-needs care'],
        sort_order: 3,
    },
];

/** (weekday, opens_at_minutes, closes_at_minutes, closed) — clinic-local. */
export const HOURS: [number, number, number, boolean][] = [
    [0, 0, 0, true],
    [1, 8 * 60, 17 * 60, false],
    [2, 8 * 60, 17 * 60, false],
    [3, 8 * 60, 17 * 60, false],
    [4, 8 * 60, 17 * 60, false],
    [5, 8 * 60, 15 * 60, false],
    [6, 9 * 60, 13 * 60, false],
];

export const HOLIDAYS: [string, string][] = [
    ['2027-01-01', "New Year's Day"],
    ['2027-05-31', 'Memorial Day'],
    ['2027-07-05', 'Independence Day (observed)'],
    ['2027-09-06', 'Labor Day'],
    ['2027-11-25', 'Thanksgiving Day'],
    ['2027-11-26', 'Day after Thanksgiving'],
    ['2027-12-24', 'Christmas Eve'],
    ['2027-12-27', 'Christmas Day (observed)'],
];

export function priceLabel(cents: number): string {
    return cents % 100 === 0 ? `$${Math.round(cents / 100)}` : `$${(cents / 100).toFixed(2)}`;
}

export function durationLabel(minutes: number): string {
    if (minutes < 60) {
        return `${minutes} min`;
    }

    const hours = Math.floor(minutes / 60);

    return minutes % 60 === 0 ? `${hours} hr` : `${hours} hr ${minutes % 60} min`;
}
