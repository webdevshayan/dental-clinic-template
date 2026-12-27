import { Pool } from 'pg';

import { DENTISTS, HOLIDAYS, HOURS, SERVICES } from './facts';

/**
 * Postgres access with lazy, idempotent schema + seed setup so a fresh Neon
 * database provisions itself on first request (and the hourly cron can repair
 * demo content). Booking writes rely on the partial unique index, exactly like
 * the Rust app's migration.
 */

declare global {
    // eslint-disable-next-line no-var
    var __clinicPool: Pool | undefined;
}

function pool(): Pool {
    globalThis.__clinicPool ??= new Pool({
        connectionString: process.env.DATABASE_URL,
        ssl: process.env.DATABASE_URL?.includes('localhost') || process.env.DATABASE_URL?.includes('127.0.0.1') ? undefined : { rejectUnauthorized: false },
        max: 5,
    });

    return globalThis.__clinicPool;
}

export function query<T>(text: string, values: unknown[] = []): Promise<T[]> {
    return pool().query(text, values).then((result) => result.rows as T[]);
}

let schemaReady: Promise<void> | null = null;

export async function ensureReady(): Promise<void> {
    schemaReady ??= (async () => {
        await query(`
            CREATE TABLE IF NOT EXISTS services (
                id SERIAL PRIMARY KEY,
                slug TEXT NOT NULL UNIQUE,
                name TEXT NOT NULL,
                description TEXT NOT NULL,
                answer_summary TEXT NOT NULL DEFAULT '',
                category TEXT NOT NULL,
                price_cents BIGINT NOT NULL,
                duration_minutes INT NOT NULL,
                new_patient_only BOOLEAN NOT NULL DEFAULT FALSE,
                active BOOLEAN NOT NULL DEFAULT TRUE,
                sort_order BIGINT NOT NULL DEFAULT 0,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            )
        `);
        await query(`
            CREATE TABLE IF NOT EXISTS dentists (
                id SERIAL PRIMARY KEY,
                name TEXT NOT NULL,
                credentials TEXT NOT NULL,
                bio TEXT NOT NULL,
                specialties JSONB NOT NULL DEFAULT '[]'::jsonb,
                active BOOLEAN NOT NULL DEFAULT TRUE,
                sort_order BIGINT NOT NULL DEFAULT 0,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            )
        `);
        await query(`
            CREATE TABLE IF NOT EXISTS clinic_hours (
                id SERIAL PRIMARY KEY,
                weekday INT NOT NULL UNIQUE,
                opens_at_minutes INT NOT NULL,
                closes_at_minutes INT NOT NULL,
                closed BOOLEAN NOT NULL DEFAULT FALSE,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            )
        `);
        await query(`
            CREATE TABLE IF NOT EXISTS holiday_closures (
                id SERIAL PRIMARY KEY,
                date DATE NOT NULL UNIQUE,
                label TEXT NOT NULL,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            )
        `);
        await query(`
            CREATE TABLE IF NOT EXISTS appointments (
                id SERIAL PRIMARY KEY,
                service_id INT NOT NULL REFERENCES services(id) ON DELETE CASCADE,
                dentist_id INT REFERENCES dentists(id) ON DELETE SET NULL,
                patient_name TEXT NOT NULL,
                patient_phone TEXT NOT NULL,
                patient_email TEXT NOT NULL,
                patient_type TEXT NOT NULL,
                payment_option TEXT NOT NULL,
                insurance_carrier TEXT,
                insurance_member_id TEXT,
                notes TEXT,
                slot_start TIMESTAMPTZ NOT NULL,
                status TEXT NOT NULL DEFAULT 'confirmed',
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            )
        `);
        // One active appointment per slot, clinic-wide. Cancelled and no-show
        // rows free the slot for rebooking without deleting history.
        await query(`
            CREATE UNIQUE INDEX IF NOT EXISTS appointments_active_slot_unique
            ON appointments (slot_start)
            WHERE status IN ('confirmed', 'completed')
        `);
        await query(`
            CREATE TABLE IF NOT EXISTS demo_states (
                id SERIAL PRIMARY KEY,
                last_reset_at TIMESTAMPTZ NOT NULL,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            )
        `);
        await query(`
            CREATE TABLE IF NOT EXISTS analytics_events (
                id SERIAL PRIMARY KEY,
                name TEXT NOT NULL,
                properties JSONB NOT NULL DEFAULT '{}'::jsonb,
                ai_referrer TEXT,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            )
        `);

        await seedIfEmpty();
    })();

    await schemaReady;

    // Lazy hourly demo reset: Vercel Hobby only allows daily crons, so every
    // request checks the reset age and triggers it when an hour has passed.
    await maybeResetDemoData();
}

/** True when the last demo reset is more than an hour old (or missing). */
async function demoResetStale(): Promise<boolean> {
    const rows = await query<{ age_seconds: string }>(
        "SELECT COALESCE(EXTRACT(EPOCH FROM (NOW() - MAX(last_reset_at)))::text, '-1') AS age_seconds FROM demo_states",
    );
    const age = Number(rows[0]?.age_seconds ?? -1);

    return age < 0 || age >= 3600;
}

/**
 * Reset the demo data when it is older than an hour. A Postgres advisory lock
 * keeps concurrent instances from resetting at the same time; the loser just
 * serves the previous consistent state.
 */
export async function maybeResetDemoData(): Promise<void> {
    if (!(await demoResetStale())) {
        return;
    }

    const client = await pool().connect();

    try {
        const locked = await client.query<{ locked: boolean }>("SELECT pg_try_advisory_lock(hashtext('demo_reset')) AS locked");

        if (locked.rows[0]?.locked !== true) {
            return;
        }

        if (await demoResetStale()) {
            await reseedDemoAppointments({ query: async (text, values) => (await client.query(text, values)).rows });
        }
    } finally {
        await client.query("SELECT pg_advisory_unlock(hashtext('demo_reset'))");
        client.release();
    }
}

async function seedIfEmpty(): Promise<void> {
    const serviceCount = await query<{ count: string }>('SELECT COUNT(*)::text AS count FROM services');

    if (serviceCount[0]?.count === '0') {
        for (const service of SERVICES) {
            await query(
                `INSERT INTO services (slug, name, description, answer_summary, category, price_cents, duration_minutes, new_patient_only, active, sort_order)
                 VALUES ($1,$2,$3,$4,$5,$6,$7,$8,TRUE,$9)
                 ON CONFLICT (slug) DO NOTHING`,
                [
                    service.slug,
                    service.name,
                    service.description,
                    service.answer_summary,
                    service.category,
                    service.price_cents,
                    service.duration_minutes,
                    service.new_patient_only,
                    service.sort_order,
                ],
            );
        }

        for (const dentist of DENTISTS) {
            await query(
                `INSERT INTO dentists (name, credentials, bio, specialties, active, sort_order)
                 VALUES ($1,$2,$3,$4::jsonb,TRUE,$5)`,
                [dentist.name, dentist.credentials, dentist.bio, JSON.stringify(dentist.specialties), dentist.sort_order],
            );
        }

        for (const [weekday, opens, closes, closed] of HOURS) {
            await query(
                `INSERT INTO clinic_hours (weekday, opens_at_minutes, closes_at_minutes, closed)
                 VALUES ($1,$2,$3,$4) ON CONFLICT (weekday) DO NOTHING`,
                [weekday, opens, closes, closed],
            );
        }

        for (const [date, label] of HOLIDAYS) {
            await query(
                `INSERT INTO holiday_closures (date, label) VALUES ($1,$2) ON CONFLICT (date) DO NOTHING`,
                [date, label],
            );
        }

        await reseedDemoAppointments({
            query: async (text, values) => (await pool().query(text, values)).rows,
        });
        await stampReset();
    }
}

export interface ServiceRow {
    id: number;
    slug: string;
    name: string;
    description: string;
    answer_summary: string;
    category: string;
    price_cents: number;
    duration_minutes: number;
    new_patient_only: boolean;
    active: boolean;
    sort_order: number;
}

export async function activeServices(): Promise<ServiceRow[]> {
    await ensureReady();

    return query<ServiceRow>('SELECT * FROM services WHERE active ORDER BY sort_order');
}

export async function activeDentists(): Promise<
    { id: number; name: string; credentials: string; bio: string; specialties: string[]; sort_order: number; active: boolean }[]
> {
    await ensureReady();

    const rows = await query<{ id: number; name: string; credentials: string; bio: string; specialties: string[]; sort_order: number }>(
        'SELECT id, name, credentials, bio, specialties, sort_order FROM dentists WHERE active ORDER BY sort_order',
    );

    return rows.map((row) => ({ ...row, specialties: row.specialties ?? [], active: true }));
}

export async function hours(): Promise<{ weekday: number; opens_at_minutes: number; closes_at_minutes: number; closed: boolean }[]> {
    await ensureReady();

    return query('SELECT weekday, opens_at_minutes, closes_at_minutes, closed FROM clinic_hours ORDER BY weekday');
}

export async function holidays(): Promise<{ date: string; label: string }[]> {
    await ensureReady();

    return query<{ date: string; label: string }>('SELECT date::text AS date, label FROM holiday_closures ORDER BY date');
}

export interface Executor {
    query<T = Record<string, unknown>>(text: string, values?: unknown[]): Promise<T[]>;
}

/** Re-seed the canonical sample appointments (used by the hourly reset). */
export async function reseedDemoAppointments(run: Executor): Promise<void> {
    await run.query('DELETE FROM appointments');
    await run.query('DELETE FROM demo_states');

    const services = await run.query<{ id: number; slug: string }>('SELECT id, slug FROM services ORDER BY sort_order');
    const dentists = await run.query<{ id: number }>('SELECT id FROM dentists ORDER BY sort_order');

    const bySlug = (slug: string) => services.find((service) => service.slug === slug) ?? services[0];

    const samples: { service: string; dentist: number | null; name: string; phone: string; email: string; patientType: string; payment: string; hour: number; status?: string; carrier?: string | null }[] = [
        { service: 'new-patient-exam-xrays', dentist: 0, name: 'Morgan Ellis', phone: '(512) 555-0120', email: 'morgan@example.com', patientType: 'new', payment: 'insurance', hour: 9, carrier: 'Delta Dental' },
        { service: 'routine-exam-cleaning', dentist: 1, name: 'Priya Raman', phone: '(512) 555-0121', email: 'priya@example.com', patientType: 'returning', payment: 'insurance', hour: 10, carrier: 'Cigna' },
        { service: 'toothache-emergency-exam', dentist: null, name: 'Dale Hutchins', phone: '(512) 555-0122', email: 'dale@example.com', patientType: 'returning', payment: 'self_pay', hour: 11 },
        { service: 'pediatric-dental-visit', dentist: 2, name: 'Ava Nguyen', phone: '(512) 555-0123', email: 'ava@example.com', patientType: 'new', payment: 'insurance', hour: 13, carrier: 'MetLife' },
        { service: 'routine-exam-cleaning', dentist: 0, name: 'Curtis Bell', phone: '(512) 555-0124', email: 'curtis@example.com', patientType: 'returning', payment: 'self_pay', hour: 14 },
        { service: 'new-patient-exam-xrays', dentist: 1, name: 'Sofia Marino', phone: '(512) 555-0125', email: 'sofia@example.com', patientType: 'new', payment: 'insurance', hour: 15, carrier: 'Aetna' },
    ];

    // Next working days, 09:00–16:00 clinic-local, Monday–Saturday.
    const slots: Date[] = [];
    const cursor = new Date();

    while (slots.length < samples.length) {
        cursor.setDate(cursor.getDate() + 1);

        if (cursor.getDay() === 0) {
            continue;
        }

        const slot = new Date(cursor);
        slot.setHours(9 + slots.length % 7, 0, 0, 0);

        if (slot.getHours() > 16) {
            continue;
        }

        slots.push(slot);
    }

    for (const [index, sample] of samples.entries()) {
        await run.query(
            `INSERT INTO appointments (service_id, dentist_id, patient_name, patient_phone, patient_email, patient_type, payment_option, insurance_carrier, slot_start, status)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'confirmed')`,
            [
                bySlug(sample.service).id,
                sample.dentist !== null ? (dentists[sample.dentist]?.id ?? null) : null,
                sample.name,
                sample.phone,
                sample.email,
                sample.patientType,
                sample.payment,
                sample.carrier ?? null,
                slots[index],
            ],
        );
    }

    // A little history so "Completed" and "No-show" statuses appear in the admin.
    const historyDay = new Date();

    historyDay.setDate(historyDay.getDate() - 9);

    const cleaning = bySlug('routine-exam-cleaning');
    const emergency = bySlug('toothache-emergency-exam');
    const past = (hour: number) => {
        const stamp = new Date(historyDay);

        stamp.setHours(hour, 0, 0, 0);

        return stamp;
    };

    await run.query(
        `INSERT INTO appointments (service_id, dentist_id, patient_name, patient_phone, patient_email, patient_type, payment_option, slot_start, status)
         VALUES ($1,$2,'Harold Finch','(512) 555-0171','harold@example.com','returning','self_pay',$3,'completed')`,
        [cleaning.id, dentists[0]?.id ?? null, past(9)],
    );
    await run.query(
        `INSERT INTO appointments (service_id, patient_name, patient_phone, patient_email, patient_type, payment_option, insurance_carrier, slot_start, status)
         VALUES ($1,'Renee Watts','(512) 555-0182','renee@example.com','new','insurance','Cigna',$2,'no_show')`,
        [emergency.id, past(10)],
    );

    await run.query('INSERT INTO demo_states (last_reset_at) VALUES (NOW())');
}

export async function stampReset(): Promise<void> {
    await query('INSERT INTO demo_states (last_reset_at) VALUES (NOW())');
}
