'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { headers } from 'next/headers';

import { currentPatient, requirePatient, signInPatient, signOutPatient, verifyPatientCredentials } from '@/lib/auth';
import { ensureReady, logNotification, query, run } from '@/lib/db';
import { hashPassword } from '@/lib/passwords';

/**
 * Patient portal mutations. Sessions are signed httpOnly cookies; every
 * action re-checks ownership server-side (patients can only cancel their own
 * appointments and review their own completed visits). Login and register are
 * rate-limited per IP.
 */

function refreshPortal(): void {
    ['/portal', '/portal/history', '/'].forEach((path) => revalidatePath(path));
}

// Per-instance rate limit: 5 auth attempts per minute per IP.
const WINDOW_MS = 60_000;
const LIMIT = 5;
const hits = new Map<string, number[]>();

function throttled(ip: string): boolean {
    const now = Date.now();
    const recent = (hits.get(ip) ?? []).filter((stamp) => now - stamp < WINDOW_MS);

    recent.push(now);
    hits.set(ip, recent);

    if (hits.size > 10_000) {
        hits.clear();
    }

    return recent.length > LIMIT;
}

async function clientIp(): Promise<string> {
    const store = await headers();

    return store.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
}

export async function registerAction(_prev: { error?: string } | undefined, formData: FormData): Promise<{ error?: string }> {
    const ip = await clientIp();

    if (throttled(ip)) {
        return { error: 'Too many attempts. Please wait a minute and try again.' };
    }

    await ensureReady();

    const name = String(formData.get('name') ?? '').trim().slice(0, 120);
    const email = String(formData.get('email') ?? '').trim().slice(0, 255);
    const phone = String(formData.get('phone') ?? '').trim().slice(0, 40);
    const password = String(formData.get('password') ?? '');

    if (!name || /<[^>]*>/.test(name)) {
        return { error: 'Please enter your name without markup.' };
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return { error: 'Please enter a valid email address.' };
    }

    if (password.length < 8) {
        return { error: 'Password must be at least 8 characters.' };
    }

    if (phone && !/^[\d\s()+.\-]{7,}$/.test(phone)) {
        return { error: 'Please enter a valid phone number.' };
    }

    const existing = await query<{ id: number }>('SELECT id FROM patients WHERE lower(email) = lower(?)', [email]);

    if (existing[0]) {
        return { error: 'An account with this email already exists — please sign in instead.' };
    }

    await run('INSERT INTO patients (name, email, phone, password_hash) VALUES (?, ?, ?, ?)', [name, email, phone, hashPassword(password)]);

    // Claim any appointments the patient already booked with this email.
    await run('UPDATE appointments SET patient_id = (SELECT id FROM patients WHERE lower(email) = lower(?)) WHERE lower(patient_email) = lower(?) AND patient_id IS NULL', [email, email]);

    const rows = await query<{ id: number; name: string; email: string; phone: string }>('SELECT id, name, email, phone FROM patients WHERE lower(email) = lower(?)', [email]);
    const patient = rows[0];

    if (!patient) {
        return { error: 'Could not create the account. Please try again.' };
    }

    await logNotification('portal_registered', 'patient', patient.id, `Account created for ${email}`);
    await signInPatient(patient);
    refreshPortal();
    redirect('/portal');
}

export async function loginAction(_prev: { error?: string } | undefined, formData: FormData): Promise<{ error?: string }> {
    const ip = await clientIp();

    if (throttled(ip)) {
        return { error: 'Too many attempts. Please wait a minute and try again.' };
    }

    await ensureReady();

    const email = String(formData.get('email') ?? '').trim().slice(0, 255);
    const password = String(formData.get('password') ?? '').slice(0, 512);
    const user = await verifyPatientCredentials(email, password);

    if (!user) {
        return { error: 'Email or password is incorrect.' };
    }

    // Claim appointments booked with this email before the account existed.
    await run('UPDATE appointments SET patient_id = ? WHERE lower(patient_email) = lower(?) AND patient_id IS NULL', [user.id, user.email]);

    await signInPatient(user);
    refreshPortal();
    redirect('/portal');
}

export async function logoutAction(): Promise<void> {
    await signOutPatient();
    redirect('/portal/login');
}

export async function cancelAppointmentAction(appointmentId: number): Promise<{ ok?: true; error?: string }> {
    const patient = await requirePatient();
    await ensureReady();

    const rows = await query<{ id: number; status: string; patient_id: number | null; slot_start: string }>(
        'SELECT id, status, patient_id, slot_start FROM appointments WHERE id = ?',
        [appointmentId],
    );
    const appointment = rows[0];

    if (!appointment || appointment.patient_id !== patient.id) {
        return { error: 'Appointment not found.' };
    }

    if (appointment.status !== 'confirmed') {
        return { error: 'Only confirmed upcoming appointments can be cancelled.' };
    }

    const start = new Date(appointment.slot_start);

    if (start.getTime() < Date.now()) {
        return { error: 'This appointment already started — please call us to make changes.' };
    }

    await run('UPDATE appointments SET status = ?, updated_at = datetime(\'now\') WHERE id = ?', ['cancelled', appointmentId]);
    await logNotification('appointment_cancelled', 'appointment', appointmentId, `Cancelled by patient ${patient.email}`);
    refreshPortal();

    return { ok: true };
}

export async function submitReviewAction(appointmentId: number, rating: number, comment: string): Promise<{ ok?: true; error?: string }> {
    const patient = await requirePatient();
    await ensureReady();

    const rows = await query<{ id: number; patient_id: number | null; status: string }>('SELECT id, patient_id, status FROM appointments WHERE id = ?', [appointmentId]);
    const appointment = rows[0];

    if (!appointment || appointment.patient_id !== patient.id) {
        return { error: 'Appointment not found.' };
    }

    if (appointment.status !== 'completed') {
        return { error: 'You can review a visit once it is completed.' };
    }

    const stars = Math.round(Number(rating));

    if (!Number.isInteger(stars) || stars < 1 || stars > 5) {
        return { error: 'Please pick a rating from 1 to 5 stars.' };
    }

    const existing = await query<{ id: number }>('SELECT id FROM reviews WHERE appointment_id = ?', [appointmentId]);

    if (existing[0]) {
        return { error: 'You already reviewed this visit.' };
    }

    await run('INSERT INTO reviews (patient_id, appointment_id, rating, comment) VALUES (?, ?, ?, ?)', [
        patient.id,
        appointmentId,
        stars,
        comment.trim().slice(0, 1000),
    ]);
    await logNotification('review_submitted', 'review', appointmentId, `${stars} stars from ${patient.email}`);
    refreshPortal();

    return { ok: true };
}
