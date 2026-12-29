/**
 * Demo-data seed script for the Bright Smiles site.
 *
 *   npm run seed            # uses DATABASE_URL (default file:local.db)
 *   DATABASE_URL=file:demo.db npm run seed
 *
 * The schema itself auto-provisions on first app request (lib/db.ts); this
 * script additionally seeds REALISTIC DEMO content so the admin and portal
 * have something to show: sample appointments (future + past), a demo patient
 * account, an approved review, and two inquiries for triage. Keep the DDL here
 * in sync with lib/db.ts — the app tolerates an already-provisioned database.
 */
import { createClient } from '@libsql/client';
import { randomBytes, scryptSync } from 'node:crypto';

const url = process.env.DATABASE_URL ?? 'file:local.db';
const db = createClient({ url, authToken: process.env.DATABASE_AUTH_TOKEN || undefined });

const hash = (password) => {
    const salt = randomBytes(16).toString('hex');

    return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
};

const code = () => {
    const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    let out = '';

    for (const byte of randomBytes(8)) out += alphabet[byte % alphabet.length];

    return out;
};

const DDL = [
    `CREATE TABLE IF NOT EXISTS services (
        id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
        description TEXT NOT NULL, answer_summary TEXT NOT NULL DEFAULT '', category TEXT NOT NULL,
        price_cents INTEGER NOT NULL, duration_minutes INTEGER NOT NULL, new_patient_only INTEGER NOT NULL DEFAULT 0,
        active INTEGER NOT NULL DEFAULT 1, sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS dentists (
        id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, credentials TEXT NOT NULL, bio TEXT NOT NULL,
        specialties TEXT NOT NULL DEFAULT '[]', active INTEGER NOT NULL DEFAULT 1, sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS clinic_hours (
        id INTEGER PRIMARY KEY AUTOINCREMENT, weekday INTEGER NOT NULL UNIQUE, opens_at_minutes INTEGER NOT NULL,
        closes_at_minutes INTEGER NOT NULL, closed INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS holiday_closures (
        id INTEGER PRIMARY KEY AUTOINCREMENT, date TEXT NOT NULL UNIQUE, label TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS appointments (
        id INTEGER PRIMARY KEY AUTOINCREMENT, service_id INTEGER NOT NULL REFERENCES services(id),
        dentist_id INTEGER REFERENCES dentists(id), patient_id INTEGER REFERENCES patients(id),
        patient_name TEXT NOT NULL, patient_phone TEXT NOT NULL, patient_email TEXT NOT NULL,
        patient_type TEXT NOT NULL, payment_option TEXT NOT NULL, insurance_carrier TEXT,
        insurance_member_id TEXT, notes TEXT, slot_start TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'confirmed',
        confirmation_code TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now')))`,
    `CREATE UNIQUE INDEX IF NOT EXISTS appointments_active_dentist_slot_unique ON appointments (dentist_id, slot_start) WHERE status IN ('confirmed', 'completed')`,
    `CREATE TABLE IF NOT EXISTS patients (
        id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
        phone TEXT NOT NULL DEFAULT '', password_hash TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS inquiries (
        id INTEGER PRIMARY KEY AUTOINCREMENT, ref TEXT NOT NULL UNIQUE, name TEXT NOT NULL, email TEXT NOT NULL,
        phone TEXT NOT NULL DEFAULT '', topic TEXT NOT NULL DEFAULT 'general', message TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'new', admin_note TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS reviews (
        id INTEGER PRIMARY KEY AUTOINCREMENT, patient_id INTEGER NOT NULL REFERENCES patients(id),
        appointment_id INTEGER NOT NULL UNIQUE REFERENCES appointments(id), rating INTEGER NOT NULL,
        comment TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'pending', created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS admin_users (
        id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL DEFAULT 'Clinic owner',
        password_hash TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS notification_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT, channel TEXT NOT NULL DEFAULT 'in_app', template TEXT NOT NULL,
        related_type TEXT NOT NULL DEFAULT 'appointment', related_id INTEGER, detail TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS analytics_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, properties TEXT NOT NULL DEFAULT '{}',
        ai_referrer TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
];

const SERVICES = [
    ['new-patient-exam-xrays', 'New Patient Exam & X-Rays', 'A comprehensive first visit for new patients: a full oral exam, digital X-rays, a gum health check, an oral cancer screening, and a personalized treatment plan.', 'Your first visit includes a full oral exam, digital X-rays, a gum health check, and a personalized treatment plan. It takes about 60 minutes and ends with a clear, pressure-free explanation of anything we find.', 'routine', 9900, 60, 1, 1],
    ['routine-exam-cleaning', 'Routine Exam & Cleaning', 'A professional cleaning by our hygienist to remove plaque and tartar, followed by a dentist exam and polish.', 'A routine visit pairs a professional cleaning with a dentist exam. Most patients are in and out in 45 minutes, twice a year, and it is the single easiest way to avoid costlier dental work later.', 'routine', 12000, 45, 0, 2],
    ['deep-cleaning', 'Deep Cleaning (Scaling & Root Planing)', 'A therapeutic deep cleaning for gum disease: scaling below the gumline and root planing to help gums reattach.', 'Deep cleaning treats early gum disease by cleaning below the gumline and smoothing tooth roots. It is typically done over two visits with numbing gel, and most patients describe it as uncomfortable rather than painful.', 'routine', 24000, 90, 0, 3],
    ['toothache-emergency-exam', 'Toothache / Emergency Exam', 'Same-day evaluation for dental pain, swelling, or a broken tooth.', 'For a toothache, swelling, or a broken tooth, we hold same-day slots every working day. The 30-minute exam finds the cause, starts pain relief, and leaves you with clear options and pricing before anything else happens.', 'emergency', 8900, 30, 0, 4],
    ['emergency-toothache-relief', 'Emergency Toothache Relief', 'Immediate treatment to stop dental pain: temporary fillings, lost-filling or crown repair, or extraction when fastest.', 'Emergency relief treatment aims to stop the pain in a single visit — a temporary filling, a lost crown repair, or medication as needed. If a tooth cannot be saved, the dentist explains extraction options before doing anything.', 'emergency', 15000, 45, 0, 5],
    ['dental-fillings', 'Dental Fillings', 'Tooth-colored composite fillings for cavities and small fractures, placed in one visit.', 'Composite fillings repair cavities with tooth-colored material in a single visit. The tooth is numbed first, the decay is removed, and the filling is shaped and polished so it feels natural when you bite.', 'restorative', 18500, 60, 0, 6],
    ['root-canal-therapy', 'Root Canal Therapy', 'Treatment for an infected or badly decayed tooth: the infected pulp is removed and the tooth is saved.', 'A root canal removes infected tissue inside a tooth, cleans and seals the canals, and saves the tooth. With modern numbing it feels similar to a long filling appointment, and it relieves the pain that brought you in.', 'restorative', 85000, 90, 0, 7],
    ['root-canal-consult', 'Root Canal Consult', 'A focused evaluation of whether a tooth needs a root canal, a filling, or an extraction.', 'A root canal consult answers one question: what does this tooth actually need? Digital images plus an exam determine whether a root canal, filling, or extraction is the right call, and you get pricing for each option.', 'restorative', 7500, 30, 0, 8],
    ['pediatric-dental-visit', 'Pediatric Dental Visit', 'A gentle checkup and cleaning for children ages 1–12, with fluoride varnish.', 'Children\'s visits are short, gentle, and positive: a soft cleaning, fluoride varnish, a growth check, and coaching for parents. First visits are deliberately easy so kids leave thinking the dentist is a normal, friendly place.', 'pediatric', 7900, 40, 0, 9],
    ['teeth-whitening', 'Take-Home Whitening Kit', 'Custom-fitted whitening trays with professional-grade gel for at-home use.', 'The take-home whitening kit uses custom trays and professional gel for one to two weeks. It whitens more gradually than in-office systems, which means less sensitivity and a more even result.', 'cosmetic', 35000, 45, 0, 10],
];

const DENTISTS = [
    ['Dr. Sarah Mitchell', 'DMD, FAGD', 'Family dentistry with a calm, explanation-first chair manner; fifteen years across every age.', '["Family dentistry","Preventive care","Cosmetic dentistry"]', 1],
    ['Dr. James Okafor', 'DDS', 'Restorative and emergency dentistry: root canals, crowns, fillings — out of pain, fast.', '["Restorative dentistry","Emergency care","Root canal therapy"]', 2],
    ['Dr. Emily Chen', 'DDS, MSD', 'Pediatric program lead; tell-show-do visits, gentle language, and a legendary prize drawer.', '["Pediatric dentistry","Early prevention","Special-needs care"]', 3],
];

const HOLIDAYS = [
    ['2027-01-01', "New Year's Day"],
    ['2027-05-31', 'Memorial Day'],
    ['2027-07-05', 'Independence Day (observed)'],
    ['2027-09-06', 'Labor Day'],
    ['2027-11-25', 'Thanksgiving Day'],
    ['2027-11-26', 'Day after Thanksgiving'],
    ['2027-12-24', 'Christmas Eve'],
    ['2027-12-27', 'Christmas Day (observed)'],
];

const HOURS = [
    [0, 0, 0, 1],
    [1, 480, 1020, 0],
    [2, 480, 1020, 0],
    [3, 480, 1020, 0],
    [4, 480, 1020, 0],
    [5, 480, 900, 0],
    [6, 540, 780, 0],
];

function clinicInstant(day, minutes) {
    const [year, month, date] = day.split('-').map(Number);
    const guess = new Date(Date.UTC(year, month - 1, date, 12, 0, 0));
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(guess);
    const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
    const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
    const offset = hour * 60 + minute - 720;

    return new Date(Date.UTC(year, month - 1, date, 0, minutes - offset, 0));
}

function nextOpenDays(count) {
    const days = [];
    const cursor = new Date();

    while (days.length < count) {
        cursor.setDate(cursor.getDate() + 1);

        const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(cursor);

        if (new Date(`${day}T12:00:00Z`).getUTCDay() !== 0) {
            days.push(day);
        }
    }

    return days;
}

async function main() {
    for (const statement of DDL) {
        await db.execute(statement);
    }

    for (const [slug, name, description, summary, category, price, duration, newOnly, order] of SERVICES) {
        await db.execute({
            sql: `INSERT INTO services (slug, name, description, answer_summary, category, price_cents, duration_minutes, new_patient_only, active, sort_order)
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?) ON CONFLICT (slug) DO NOTHING`,
            args: [slug, name, description, summary, category, price, duration, newOnly, order],
        });
    }

    for (const [name, credentials, bio, specialties, order] of DENTISTS) {
        await db.execute({
            sql: 'INSERT INTO dentists (name, credentials, bio, specialties, active, sort_order) SELECT ?, ?, ?, ?, 1, ? WHERE NOT EXISTS (SELECT 1 FROM dentists WHERE name = ?)',
            args: [name, credentials, bio, specialties, order, name],
        });
    }

    for (const [date, label] of HOLIDAYS) {
        await db.execute({
            sql: 'INSERT INTO holiday_closures (date, label) VALUES (?, ?) ON CONFLICT (date) DO NOTHING',
            args: [date, label],
        });
    }

    for (const [weekday, opens, closes, closed] of HOURS) {
        await db.execute({
            sql: 'INSERT INTO clinic_hours (weekday, opens_at_minutes, closes_at_minutes, closed) VALUES (?, ?, ?, ?) ON CONFLICT (weekday) DO NOTHING',
            args: [weekday, opens, closes, closed],
        });
    }

    const adminEmail = process.env.ADMIN_EMAIL ?? 'admin@brightsmiles.example';
    const adminPassword = process.env.ADMIN_PASSWORD ?? 'demo-admin-2026';

    await db.execute({
        sql: 'INSERT INTO admin_users (email, name, password_hash) VALUES (?, ?, ?) ON CONFLICT (email) DO NOTHING',
        args: [adminEmail, process.env.ADMIN_NAME ?? 'Clinic owner', hash(adminPassword)],
    });

    const services = Object.fromEntries((await db.execute('SELECT id, slug FROM services ORDER BY sort_order')).rows.map((row) => [row.slug, Number(row.id)]));
    const dentists = (await db.execute('SELECT id, name FROM dentists ORDER BY sort_order')).rows.map((row) => ({ id: Number(row.id), name: String(row.name) }));
    const days = nextOpenDays(4);

    const patientEmail = 'demo@brightsmiles.example';
    const patientPassword = 'demo-patient-2026';

    await db.execute({
        sql: 'INSERT INTO patients (name, email, phone, password_hash) VALUES (?, ?, ?, ?) ON CONFLICT (email) DO NOTHING',
        args: ['Dana Demo', patientEmail, '(512) 555-0100', hash(patientPassword)],
    });
    await db.execute({
        sql: `UPDATE appointments SET patient_id = (SELECT id FROM patients WHERE email = ?) WHERE lower(patient_email) = lower(?) AND patient_id IS NULL`,
        args: [patientEmail, patientEmail],
    });

    const existing = (await db.execute("SELECT COUNT(*) AS count FROM appointments WHERE status IN ('confirmed','completed')")).rows[0];

    if (Number(existing.count) === 0) {
        const samples = [
            ['Jordan Pace', '(512) 555-0131', 'jordan@example.com', 'new', 'insurance', 'Delta Dental', 0, services['new-patient-exam-xrays'], 9],
            ['Dana Demo', '(512) 555-0100', patientEmail, 'returning', 'self_pay', null, 1, services['routine-exam-cleaning'], 10],
            ['Marcus Webb', '(512) 555-0133', 'marcus@example.com', 'returning', 'self_pay', null, 2, services['toothache-emergency-exam'], 11],
            ['Lena Ortiz', '(512) 555-0134', 'lena@example.com', 'new', 'insurance', 'Aetna', 0, services['pediatric-dental-visit'], 14],
        ];

        for (const [index, sample] of samples.entries()) {
            const [name, phone, email, type, payment, carrier, dentistIndex, serviceId, hour] = sample;
            const slot = clinicInstant(days[Math.min(index, days.length - 1)], hour * 60);

            await db.execute({
                sql: `INSERT INTO appointments (service_id, dentist_id, patient_name, patient_phone, patient_email, patient_type, payment_option, insurance_carrier, slot_start, status, confirmation_code)
                      SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed', ?
                      WHERE NOT EXISTS (SELECT 1 FROM appointments WHERE slot_start = ? AND dentist_id = ? AND status IN ('confirmed','completed'))`,
                args: [serviceId, dentists[dentistIndex].id, name, phone, email, type, payment, carrier, slot.toISOString(), code(), slot.toISOString(), dentists[dentistIndex].id],
            });
        }

        // Completed history for the demo patient + an approved review.
        const past = new Date();

        past.setDate(past.getDate() - 21);

        const pastDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(past);
        const pastSlot = clinicInstant(pastDay, 10 * 60);

        const inserted = await db.execute({
            sql: `INSERT INTO appointments (service_id, dentist_id, patient_id, patient_name, patient_phone, patient_email, patient_type, payment_option, slot_start, status, confirmation_code)
                  SELECT ?, ?, (SELECT id FROM patients WHERE email = ?), 'Dana Demo', '(512) 555-0100', ?, 'returning', 'self_pay', ?, 'completed', ?
                  WHERE NOT EXISTS (SELECT 1 FROM appointments WHERE slot_start = ? AND dentist_id = ? AND status IN ('confirmed','completed')) RETURNING id`,
            args: [services['routine-exam-cleaning'], dentists[0].id, patientEmail, patientEmail, pastSlot.toISOString(), code(), pastSlot.toISOString(), dentists[0].id],
        });

        if (inserted.rows.length > 0) {
            await db.execute({
                sql: `INSERT INTO reviews (patient_id, appointment_id, rating, comment, status)
                      SELECT (SELECT id FROM patients WHERE email = ?), ?, 5, 'The cleaning was thorough and everything was explained before it happened. Best dental visit I have had.', 'approved'
                      WHERE NOT EXISTS (SELECT 1 FROM reviews WHERE appointment_id = ?)`,
                args: [patientEmail, Number(inserted.rows[0].id), Number(inserted.rows[0].id)],
            });
        }
    }

    const inquiryCount = (await db.execute('SELECT COUNT(*) AS count FROM inquiries')).rows[0];

    if (Number(inquiryCount.count) === 0) {
        await db.execute({
            sql: `INSERT INTO inquiries (ref, name, email, phone, topic, message, status) VALUES (?, ?, ?, ?, ?, ?, 'new')
                  ON CONFLICT (ref) DO NOTHING`,
            args: ['INQ-DEMO01', 'Tara Whitfield', 'tara@example.com', '(512) 555-0141', 'insurance', 'Does my Guardian PPO cover the deep cleaning? What would my copay look like?', ],
        });
        await db.execute({
            sql: `INSERT INTO inquiries (ref, name, email, phone, topic, message, status, admin_note) VALUES (?, ?, ?, ?, ?, ?, 'contacted', ?)
                  ON CONFLICT (ref) DO NOTHING`,
            args: ['INQ-DEMO02', 'Owen Blake', 'owen@example.com', '', 'general', 'Do you see kids under 3? Trying to set up first visits for twins.', 'Called back — booked consults for both twins next month.'],
        });
    }

    console.log(`Seed complete for ${url}`);
    console.log(`  Admin login:  ${adminEmail} / ${adminPassword}`);
    console.log(`  Patient demo: ${patientEmail} / ${patientPassword}`);
    await db.close();
}

main().catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
});
