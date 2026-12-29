import { createClient, type Client } from '@libsql/client';

import { DENTISTS, HOLIDAYS, HOURS, SERVICES } from './facts';

/**
 * libSQL/Turso access. `DATABASE_URL` accepts a local file (`file:local.db`)
 * or a remote Turso database (`libsql://…`) — the same code path serves both.
 * Schema + catalog seed themselves idempotently on first use; a rejected
 * init is never cached so a transient database outage cannot poison later
 * requests (the old pool cached a failed schema promise forever).
 */

declare global {
    // eslint-disable-next-line no-var
    var __clinicDb: Client | undefined;
}

function client(): Client {
    globalThis.__clinicDb ??= createClient({
        url: process.env.DATABASE_URL ?? 'file:local.db',
        authToken: process.env.DATABASE_AUTH_TOKEN || undefined,
    });

    return globalThis.__clinicDb;
}

export async function query<T>(text: string, values: unknown[] = []): Promise<T[]> {
    const result = await client().execute({ sql: text, args: values as never[] });

    return result.rows as unknown as T[];
}

export async function run(text: string, values: unknown[] = []): Promise<void> {
    await client().execute({ sql: text, args: values as never[] });
}

let schemaReady: Promise<void> | null = null;

export function ensureReady(): Promise<void> {
    schemaReady ??= (async () => {
        await run(`CREATE TABLE IF NOT EXISTS services (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            slug TEXT NOT NULL UNIQUE,
            name TEXT NOT NULL,
            description TEXT NOT NULL,
            answer_summary TEXT NOT NULL DEFAULT '',
            category TEXT NOT NULL,
            price_cents INTEGER NOT NULL,
            duration_minutes INTEGER NOT NULL,
            new_patient_only INTEGER NOT NULL DEFAULT 0,
            active INTEGER NOT NULL DEFAULT 1,
            sort_order INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        )`);
        await run(`CREATE TABLE IF NOT EXISTS dentists (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            credentials TEXT NOT NULL,
            bio TEXT NOT NULL,
            specialties TEXT NOT NULL DEFAULT '[]',
            active INTEGER NOT NULL DEFAULT 1,
            sort_order INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        )`);
        await run(`CREATE TABLE IF NOT EXISTS clinic_hours (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            weekday INTEGER NOT NULL UNIQUE,
            opens_at_minutes INTEGER NOT NULL,
            closes_at_minutes INTEGER NOT NULL,
            closed INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        )`);
        await run(`CREATE TABLE IF NOT EXISTS holiday_closures (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            date TEXT NOT NULL UNIQUE,
            label TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        )`);
        await run(`CREATE TABLE IF NOT EXISTS appointments (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            service_id INTEGER NOT NULL REFERENCES services(id),
            dentist_id INTEGER REFERENCES dentists(id),
            patient_id INTEGER REFERENCES patients(id),
            patient_name TEXT NOT NULL,
            patient_phone TEXT NOT NULL,
            patient_email TEXT NOT NULL,
            patient_type TEXT NOT NULL,
            payment_option TEXT NOT NULL,
            insurance_carrier TEXT,
            insurance_member_id TEXT,
            notes TEXT,
            slot_start TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'confirmed',
            confirmation_code TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        )`);
        // One active appointment per dentist per slot start: cancelled and
        // no-show rows free the slot without deleting history. Overlapping
        // runtimes are additionally rejected in lib/booking.ts.
        await run(`CREATE UNIQUE INDEX IF NOT EXISTS appointments_active_dentist_slot_unique
            ON appointments (dentist_id, slot_start)
            WHERE status IN ('confirmed', 'completed')`);
        await run(`CREATE TABLE IF NOT EXISTS patients (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE,
            phone TEXT NOT NULL DEFAULT '',
            password_hash TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
        )`);
        await run(`CREATE TABLE IF NOT EXISTS inquiries (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            ref TEXT NOT NULL UNIQUE,
            name TEXT NOT NULL,
            email TEXT NOT NULL,
            phone TEXT NOT NULL DEFAULT '',
            topic TEXT NOT NULL DEFAULT 'general',
            message TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'new',
            admin_note TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        )`);
        await run(`CREATE TABLE IF NOT EXISTS reviews (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            patient_id INTEGER NOT NULL REFERENCES patients(id),
            appointment_id INTEGER NOT NULL UNIQUE REFERENCES appointments(id),
            rating INTEGER NOT NULL,
            comment TEXT NOT NULL DEFAULT '',
            status TEXT NOT NULL DEFAULT 'pending',
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
        )`);
        await run(`CREATE TABLE IF NOT EXISTS admin_users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            email TEXT NOT NULL UNIQUE,
            name TEXT NOT NULL DEFAULT 'Clinic owner',
            password_hash TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
        )`);
        await run(`CREATE TABLE IF NOT EXISTS notification_log (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            channel TEXT NOT NULL DEFAULT 'in_app',
            template TEXT NOT NULL,
            related_type TEXT NOT NULL DEFAULT 'appointment',
            related_id INTEGER,
            detail TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
        )`);
        await run(`CREATE TABLE IF NOT EXISTS analytics_events (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            properties TEXT NOT NULL DEFAULT '{}',
            ai_referrer TEXT,
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
        )`);

        await seedCatalog();
    })().catch((error: unknown) => {
        // Never cache a failed init: the next request retries.
        schemaReady = null;

        throw error;
    });

    return schemaReady;
}

async function seedCatalog(): Promise<void> {
    const serviceCount = await query<{ count: number }>('SELECT COUNT(*) AS count FROM services');

    if (Number(serviceCount[0]?.count ?? 0) > 0) {
        return;
    }

    for (const service of SERVICES) {
        await run(
            `INSERT INTO services (slug, name, description, answer_summary, category, price_cents, duration_minutes, new_patient_only, active, sort_order)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
             ON CONFLICT (slug) DO NOTHING`,
            [
                service.slug,
                service.name,
                service.description,
                service.answer_summary,
                service.category,
                service.price_cents,
                service.duration_minutes,
                service.new_patient_only ? 1 : 0,
                service.sort_order,
            ],
        );
    }

    for (const dentist of DENTISTS) {
        await run(
            `INSERT INTO dentists (name, credentials, bio, specialties, active, sort_order)
             VALUES (?, ?, ?, ?, 1, ?)`,
            [dentist.name, dentist.credentials, dentist.bio, JSON.stringify(dentist.specialties), dentist.sort_order],
        );
    }

    for (const [weekday, opens, closes, closed] of HOURS) {
        await run(
            `INSERT INTO clinic_hours (weekday, opens_at_minutes, closes_at_minutes, closed)
             VALUES (?, ?, ?, ?) ON CONFLICT (weekday) DO NOTHING`,
            [weekday, opens, closes, closed ? 1 : 0],
        );
    }

    for (const [date, label] of HOLIDAYS) {
        await run(`INSERT INTO holiday_closures (date, label) VALUES (?, ?) ON CONFLICT (date) DO NOTHING`, [date, label]);
    }

    const { ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME, hashPassword } = await import('./passwords');

    if (ADMIN_EMAIL && ADMIN_PASSWORD) {
        await run(
            `INSERT INTO admin_users (email, name, password_hash) VALUES (?, ?, ?)
             ON CONFLICT (email) DO NOTHING`,
            [ADMIN_EMAIL, ADMIN_NAME, hashPassword(ADMIN_PASSWORD)],
        );
    }
}

/** Append a notification record (in-app audit of every patient-facing promise). */
export async function logNotification(template: string, relatedType: string, relatedId: number, detail: string): Promise<void> {
    await run('INSERT INTO notification_log (template, related_type, related_id, detail) VALUES (?, ?, ?, ?)', [template, relatedType, relatedId, detail]);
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

interface ServiceRaw {
    id: number;
    slug: string;
    name: string;
    description: string;
    answer_summary: string;
    category: string;
    price_cents: number;
    duration_minutes: number;
    new_patient_only: number;
    active: number;
    sort_order: number;
}

function toService(row: ServiceRaw): ServiceRow {
    return { ...row, new_patient_only: row.new_patient_only === 1, active: row.active === 1 };
}

export async function activeServices(): Promise<ServiceRow[]> {
    await ensureReady();

    const rows = await query<ServiceRaw>('SELECT * FROM services WHERE active = 1 ORDER BY sort_order');

    return rows.map(toService);
}

export async function allServices(): Promise<ServiceRow[]> {
    await ensureReady();

    const rows = await query<ServiceRaw>('SELECT * FROM services ORDER BY sort_order');

    return rows.map(toService);
}

export interface DentistRow {
    id: number;
    name: string;
    credentials: string;
    bio: string;
    specialties: string[];
    sort_order: number;
    active: boolean;
}

export async function activeDentists(): Promise<DentistRow[]> {
    await ensureReady();

    const rows = await query<{ id: number; name: string; credentials: string; bio: string; specialties: string | null; sort_order: number; active: number }>(
        'SELECT id, name, credentials, bio, specialties, sort_order, active FROM dentists WHERE active = 1 ORDER BY sort_order',
    );

    return rows.map((row) => ({
        ...row,
        specialties: row.specialties ? (JSON.parse(row.specialties) as string[]) : [],
        active: row.active === 1,
    }));
}

export async function allDentists(): Promise<DentistRow[]> {
    await ensureReady();

    const rows = await query<{ id: number; name: string; credentials: string; bio: string; specialties: string | null; sort_order: number; active: number }>(
        'SELECT id, name, credentials, bio, specialties, sort_order, active FROM dentists ORDER BY sort_order',
    );

    return rows.map((row) => ({
        ...row,
        specialties: row.specialties ? (JSON.parse(row.specialties) as string[]) : [],
        active: row.active === 1,
    }));
}

export async function hours(): Promise<{ weekday: number; opens_at_minutes: number; closes_at_minutes: number; closed: boolean }[]> {
    await ensureReady();

    const rows = await query<{ weekday: number; opens_at_minutes: number; closes_at_minutes: number; closed: number }>(
        'SELECT weekday, opens_at_minutes, closes_at_minutes, closed FROM clinic_hours ORDER BY weekday',
    );

    return rows.map((row) => ({ ...row, closed: row.closed === 1 }));
}

export async function holidays(): Promise<{ date: string; label: string }[]> {
    await ensureReady();

    return query('SELECT date, label FROM holiday_closures ORDER BY date');
}

export interface ApprovedReview {
    id: number;
    rating: number;
    comment: string;
    patient_name: string;
    created_at: string;
}

export async function approvedReviews(limit = 6): Promise<ApprovedReview[]> {
    await ensureReady();

    return query<ApprovedReview>(
        `SELECT r.id, r.rating, r.comment, p.name AS patient_name, r.created_at
         FROM reviews r JOIN patients p ON p.id = r.patient_id
         WHERE r.status = 'approved' AND r.rating >= 4
         ORDER BY r.created_at DESC LIMIT ?`,
        [limit],
    );
}
