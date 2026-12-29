import { createHmac, timingSafeEqual } from 'node:crypto';

import { cookies } from 'next/headers';

import { query } from './db';
import { verifyPassword } from './passwords';

/**
 * Session auth for the admin dashboard and the patient portal.
 * Sessions are HMAC-signed, expiring cookies (httpOnly, sameSite lax, secure
 * in production) — no server-side session table needed. Passwords are
 * scrypt-hashed in the database; every protected page and every server action
 * re-checks the session server-side.
 */

const ADMIN_COOKIE = 'admin_session';
const PATIENT_COOKIE = 'patient_session';
const SESSION_HOURS = 12;

function secret(): string {
    return process.env.APP_SECRET ?? 'dental-clinic-template-demo-secret';
}

function sign(payload: string): string {
    return createHmac('sha256', secret()).update(payload).digest('hex');
}

function makeToken(subject: string): string {
    const expiry = Date.now() + SESSION_HOURS * 60 * 60 * 1000;
    const payload = `${subject}.${expiry}`;

    return `${payload}.${sign(payload)}`;
}

function readToken(token: string | undefined): string | null {
    if (!token) {
        return null;
    }

    const parts = token.split('.');

    if (parts.length !== 3) {
        return null;
    }

    const [subject, expiry, signature] = parts;
    const expected = Buffer.from(sign(`${subject}.${expiry}`), 'hex');
    const given = Buffer.from(signature, 'hex');

    if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
        return null;
    }

    if (Number(expiry) < Date.now()) {
        return null;
    }

    return subject;
}

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------

export interface AdminUser {
    id: number;
    email: string;
    name: string;
}

async function adminUserById(id: number): Promise<AdminUser | null> {
    const rows = await query<{ id: number; email: string; name: string }>('SELECT id, email, name FROM admin_users WHERE id = ?', [id]);

    return rows[0] ?? null;
}

/** Verify credentials against admin_users. Generic failure — no user enumeration. */
export async function verifyAdminCredentials(email: string, password: string): Promise<AdminUser | null> {
    const rows = await query<{ id: number; email: string; name: string; password_hash: string }>(
        'SELECT id, email, name, password_hash FROM admin_users WHERE lower(email) = lower(?)',
        [email],
    );
    const user = rows[0];

    if (!user || !verifyPassword(password, user.password_hash)) {
        return null;
    }

    return { id: user.id, email: user.email, name: user.name };
}

export async function signInAdmin(user: AdminUser): Promise<void> {
    const store = await cookies();

    store.set(ADMIN_COOKIE, makeToken(String(user.id)), {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: SESSION_HOURS * 60 * 60,
    });
}

export async function signOutAdmin(): Promise<void> {
    (await cookies()).delete(ADMIN_COOKIE);
}

export async function adminEmail(): Promise<string | null> {
    const admin = await currentAdmin();

    return admin?.email ?? null;
}

export async function currentAdmin(): Promise<AdminUser | null> {
    const store = await cookies();
    const subject = readToken(store.get(ADMIN_COOKIE)?.value);

    if (!subject) {
        return null;
    }

    return adminUserById(Number(subject));
}

/** Server-component guard: redirects guests to the admin login page. */
export async function requireAdmin(): Promise<AdminUser> {
    const admin = await currentAdmin();

    if (!admin) {
        const { redirect } = await import('next/navigation');

        redirect('/admin/login');
    }

    return admin as AdminUser;
}

// ---------------------------------------------------------------------------
// Patient portal
// ---------------------------------------------------------------------------

export interface PatientUser {
    id: number;
    name: string;
    email: string;
    phone: string;
}

export async function verifyPatientCredentials(email: string, password: string): Promise<PatientUser | null> {
    const rows = await query<{ id: number; name: string; email: string; phone: string; password_hash: string }>(
        'SELECT id, name, email, phone, password_hash FROM patients WHERE lower(email) = lower(?)',
        [email],
    );
    const patient = rows[0];

    if (!patient || !verifyPassword(password, patient.password_hash)) {
        return null;
    }

    return { id: patient.id, name: patient.name, email: patient.email, phone: patient.phone };
}

export async function signInPatient(patient: PatientUser): Promise<void> {
    const store = await cookies();

    store.set(PATIENT_COOKIE, makeToken(String(patient.id)), {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: SESSION_HOURS * 60 * 60 * 2,
    });
}

export async function signOutPatient(): Promise<void> {
    (await cookies()).delete(PATIENT_COOKIE);
}

export async function currentPatient(): Promise<PatientUser | null> {
    const store = await cookies();
    const subject = readToken(store.get(PATIENT_COOKIE)?.value);

    if (!subject) {
        return null;
    }

    const rows = await query<{ id: number; name: string; email: string; phone: string }>('SELECT id, name, email, phone FROM patients WHERE id = ?', [Number(subject)]);

    return rows[0] ?? null;
}

/** Server-component guard: redirects guests to the portal login page. */
export async function requirePatient(): Promise<PatientUser> {
    const patient = await currentPatient();

    if (!patient) {
        const { redirect } = await import('next/navigation');

        redirect('/portal/login');
    }

    return patient as PatientUser;
}
