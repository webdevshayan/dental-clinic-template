'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { headers } from 'next/headers';

import { requireAdmin, signInAdmin, signOutAdmin, verifyAdminCredentials } from '@/lib/auth';
import { rescheduleAppointment } from '@/lib/booking';
import { ensureReady, logNotification, query, run } from '@/lib/db';

/**
 * Admin mutations. Every action re-checks the session server-side — the
 * frontend never grants authority. Booking writes stay atomic via the
 * per-dentist partial unique index. Login is rate-limited per IP.
 */

function refreshAdmin(): void {
    ['/admin/dashboard', '/admin/appointments', '/admin/inquiries', '/admin/services', '/admin/practice', '/', '/services', '/contact'].forEach((path) =>
        revalidatePath(path),
    );
}

// Per-instance login rate limit: 5 attempts per minute per IP.
const LOGIN_WINDOW_MS = 60_000;
const LOGIN_LIMIT = 5;
const loginHits = new Map<string, number[]>();

function loginThrottled(ip: string): boolean {
    const now = Date.now();
    const recent = (loginHits.get(ip) ?? []).filter((stamp) => now - stamp < LOGIN_WINDOW_MS);

    recent.push(now);
    loginHits.set(ip, recent);

    if (loginHits.size > 10_000) {
        loginHits.clear();
    }

    return recent.length > LOGIN_LIMIT;
}

async function clientIp(): Promise<string> {
    const store = await headers();

    return store.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
}

export async function loginAction(_prev: { error?: string } | undefined, formData: FormData): Promise<{ error?: string }> {
    const ip = await clientIp();

    if (loginThrottled(ip)) {
        return { error: 'Too many sign-in attempts. Please wait a minute and try again.' };
    }

    await ensureReady();

    const email = String(formData.get('email') ?? '').trim().slice(0, 255);
    const password = String(formData.get('password') ?? '').slice(0, 512);
    const user = await verifyAdminCredentials(email, password);

    if (!user) {
        return { error: 'These credentials do not match any admin account.' };
    }

    await signInAdmin(user);
    redirect('/admin/dashboard');
}

export async function logoutAction(): Promise<void> {
    await signOutAdmin();
    redirect('/admin/login');
}

export async function setStatusAction(appointmentId: number, status: string): Promise<void> {
    await requireAdmin();
    await ensureReady();

    if (!['confirmed', 'completed', 'no_show', 'cancelled'].includes(status)) {
        throw new Error('Invalid status');
    }

    await run('UPDATE appointments SET status = ?, updated_at = datetime(\'now\') WHERE id = ?', [status, appointmentId]);
    await logNotification(`appointment_${status}`, 'appointment', appointmentId, `Status set to ${status}`);
    refreshAdmin();
}

export async function rescheduleAction(appointmentId: number, slotStart: string): Promise<{ ok?: true; error?: string }> {
    await requireAdmin();

    const result = await rescheduleAppointment(appointmentId, slotStart);

    if (!result.ok) {
        return { error: result.error };
    }

    refreshAdmin();

    return { ok: true };
}

export async function assignDentistAction(appointmentId: number, dentistId: number | null): Promise<{ ok?: true; error?: string }> {
    await requireAdmin();
    await ensureReady();

    const rows = await query<{ slot_start: string; service_id: number }>('SELECT slot_start, service_id FROM appointments WHERE id = ?', [appointmentId]);
    const appointment = rows[0];

    if (!appointment) {
        return { error: 'Appointment not found.' };
    }

    const { dentistBusy } = await import('@/lib/booking');
    const services = await query<{ duration_minutes: number }>('SELECT duration_minutes FROM services WHERE id = ?', [appointment.service_id]);
    const duration = services[0]?.duration_minutes ?? 30;
    const start = new Date(appointment.slot_start);

    if (Number.isNaN(start.getTime())) {
        return { error: 'This appointment has an invalid time.' };
    }

    if (dentistId && (await dentistBusy(dentistId, start, duration, appointmentId))) {
        return { error: 'That provider is already booked at this time.' };
    }

    await run('UPDATE appointments SET dentist_id = ?, updated_at = datetime(\'now\') WHERE id = ?', [dentistId, appointmentId]);
    refreshAdmin();

    return { ok: true };
}

export async function createServiceAction(formData: FormData): Promise<{ error?: string }> {
    await requireAdmin();
    await ensureReady();

    const name = String(formData.get('name') ?? '').trim().slice(0, 120);
    const slug = String(formData.get('slug') ?? '').trim().slice(0, 80);
    const description = String(formData.get('description') ?? '').trim().slice(0, 2000);
    const category = String(formData.get('category') ?? 'routine');
    const price = Number(formData.get('price_cents'));
    const duration = Number(formData.get('duration_minutes'));
    const summary = String(formData.get('answer_summary') ?? '').trim().slice(0, 600);

    if (!name || !/^[a-z0-9-]{2,80}$/.test(slug) || !description || !Number.isFinite(price) || price < 0 || price > 100_000_00 || !Number.isFinite(duration) || duration < 10 || duration > 480) {
        return { error: 'Please fill every field with valid values (slug: lowercase letters, numbers, dashes).' };
    }

    try {
        await run(
            `INSERT INTO services (slug, name, description, answer_summary, category, price_cents, duration_minutes, new_patient_only, active, sort_order)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
            [slug, name, description, summary, category, Math.round(price), Math.round(duration), formData.get('new_patient_only') === 'on' ? 1 : 0, Math.round(Number(formData.get('sort_order') ?? 99))],
        );
    } catch (error) {
        if (String((error as { message?: string }).message).includes('UNIQUE constraint failed')) {
            return { error: 'That URL slug is already used by another service.' };
        }

        return { error: 'Could not create the service.' };
    }

    refreshAdmin();

    return {};
}

export async function editServiceAction(
    serviceId: number,
    fields: { price_cents?: number; duration_minutes?: number; answer_summary?: string; active?: boolean },
): Promise<{ ok?: true; error?: string }> {
    await requireAdmin();
    await ensureReady();

    const sets: string[] = [];
    const values: unknown[] = [];

    if (fields.price_cents !== undefined && fields.price_cents >= 0 && fields.price_cents <= 100_000_00) {
        sets.push('price_cents = ?');
        values.push(Math.round(fields.price_cents));
    }

    if (fields.duration_minutes !== undefined && fields.duration_minutes >= 10 && fields.duration_minutes <= 480) {
        sets.push('duration_minutes = ?');
        values.push(Math.round(fields.duration_minutes));
    }

    if (fields.answer_summary !== undefined && fields.answer_summary.length <= 600) {
        sets.push('answer_summary = ?');
        values.push(fields.answer_summary);
    }

    if (fields.active !== undefined) {
        sets.push('active = ?');
        values.push(fields.active ? 1 : 0);
    }

    if (sets.length === 0) {
        return {};
    }

    sets.push("updated_at = datetime('now')");
    values.push(serviceId);

    await run(`UPDATE services SET ${sets.join(', ')} WHERE id = ?`, values);
    refreshAdmin();

    return { ok: true };
}

export async function createDentistAction(formData: FormData): Promise<{ error?: string }> {
    await requireAdmin();
    await ensureReady();

    const name = String(formData.get('name') ?? '').trim().slice(0, 120);
    const credentials = String(formData.get('credentials') ?? '').trim().slice(0, 120);
    const bio = String(formData.get('bio') ?? '').trim().slice(0, 2000);
    const specialties = String(formData.get('specialties') ?? '')
        .split(',')
        .map((item) => item.trim().slice(0, 60))
        .filter(Boolean)
        .slice(0, 6);

    if (!name || !credentials || !bio) {
        return { error: 'Name, credentials, and bio are required.' };
    }

    await run(
        `INSERT INTO dentists (name, credentials, bio, specialties, active, sort_order) VALUES (?, ?, ?, ?, 1, ?)`,
        [name, credentials, bio, JSON.stringify(specialties), Math.round(Number(formData.get('sort_order') ?? 10))],
    );

    refreshAdmin();

    return {};
}

export async function toggleDentistAction(dentistId: number, active: boolean): Promise<void> {
    await requireAdmin();
    await ensureReady();

    await run('UPDATE dentists SET active = ?, updated_at = datetime(\'now\') WHERE id = ?', [active ? 1 : 0, dentistId]);
    refreshAdmin();
}

export async function deleteDentistAction(dentistId: number): Promise<{ ok?: true; error?: string }> {
    await requireAdmin();
    await ensureReady();

    const referenced = await query<{ count: number }>('SELECT COUNT(*) AS count FROM appointments WHERE dentist_id = ?', [dentistId]);

    if (Number(referenced[0]?.count ?? 0) > 0) {
        return { error: 'This provider has appointments on record and cannot be deleted. Deactivate instead.' };
    }

    await run('DELETE FROM dentists WHERE id = ?', [dentistId]);
    refreshAdmin();

    return { ok: true };
}

export async function editHoursAction(
    hourId: number,
    fields: { opens_at_minutes: number; closes_at_minutes: number; closed: boolean },
): Promise<{ ok?: true; error?: string }> {
    await requireAdmin();
    await ensureReady();

    if (!fields.closed && fields.opens_at_minutes >= fields.closes_at_minutes) {
        return { error: 'Opening time must be before closing time.' };
    }

    await run('UPDATE clinic_hours SET opens_at_minutes = ?, closes_at_minutes = ?, closed = ?, updated_at = datetime(\'now\') WHERE id = ?', [
        Math.max(0, Math.min(24 * 60, Math.round(fields.opens_at_minutes))),
        Math.max(0, Math.min(24 * 60, Math.round(fields.closes_at_minutes))),
        fields.closed ? 1 : 0,
        hourId,
    ]);
    refreshAdmin();

    return { ok: true };
}

export async function addHolidayAction(formData: FormData): Promise<{ error?: string }> {
    await requireAdmin();
    await ensureReady();

    const date = String(formData.get('date') ?? '');
    const label = String(formData.get('label') ?? '').trim().slice(0, 120);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !label) {
        return { error: 'A valid date and label are required.' };
    }

    try {
        await run('INSERT INTO holiday_closures (date, label) VALUES (?, ?) ON CONFLICT (date) DO UPDATE SET label = excluded.label', [date, label]);
    } catch {
        return { error: 'Could not add the closure.' };
    }

    refreshAdmin();

    return {};
}

export async function deleteHolidayAction(holidayId: number): Promise<void> {
    await requireAdmin();
    await ensureReady();

    await run('DELETE FROM holiday_closures WHERE id = ?', [holidayId]);
    refreshAdmin();
}

export async function setInquiryStatusAction(inquiryId: number, status: string): Promise<void> {
    await requireAdmin();
    await ensureReady();

    if (!['new', 'contacted', 'resolved'].includes(status)) {
        throw new Error('Invalid status');
    }

    await run('UPDATE inquiries SET status = ?, updated_at = datetime(\'now\') WHERE id = ?', [status, inquiryId]);
    refreshAdmin();
}

export async function saveInquiryNoteAction(inquiryId: number, note: string): Promise<{ ok?: true; error?: string }> {
    await requireAdmin();
    await ensureReady();

    await run('UPDATE inquiries SET admin_note = ?, updated_at = datetime(\'now\') WHERE id = ?', [note.trim().slice(0, 1000), inquiryId]);
    refreshAdmin();

    return { ok: true };
}

export async function moderateReviewAction(reviewId: number, status: string): Promise<void> {
    await requireAdmin();
    await ensureReady();

    if (!['pending', 'approved', 'rejected'].includes(status)) {
        throw new Error('Invalid status');
    }

    await run('UPDATE reviews SET status = ? WHERE id = ?', [status, reviewId]);
    refreshAdmin();
}
