'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { checkCredentials, requireAdmin, signInDemoAdmin, signOutAdmin } from '@/lib/auth';
import { ensureReady, query } from '@/lib/db';

/**
 * Admin mutations for the Next.js mirror. Every action re-checks the session
 * server-side — the frontend never grants authority (same as the Rust app's
 * AdminPolicy). Booking writes stay atomic via the partial unique index.
 */

function refreshAdmin(): void {
    ['/admin/dashboard', '/admin/appointments', '/admin/services', '/admin/dentists', '/admin/hours', '/', '/services'].forEach((path) =>
        revalidatePath(path),
    );
}

export async function loginAction(_prev: { error?: string } | undefined, formData: FormData): Promise<{ error?: string }> {
    const email = String(formData.get('email') ?? '').trim();
    const password = String(formData.get('password') ?? '');

    if (!checkCredentials(email, password)) {
        return { error: 'These credentials do not match the clinic owner account.' };
    }

    await signInDemoAdmin();
    redirect('/admin/dashboard');
}

export async function demoLoginAction(): Promise<void> {
    await signInDemoAdmin();
    redirect('/admin/dashboard');
}

export async function logoutAction(): Promise<void> {
    await signOutAdmin();
    redirect('/');
}

export async function setStatusAction(appointmentId: number, status: string): Promise<void> {
    await requireAdmin();
    await ensureReady();

    if (!['confirmed', 'completed', 'no_show', 'cancelled'].includes(status)) {
        throw new Error('Invalid status');
    }

    await query('UPDATE appointments SET status = $1, updated_at = NOW() WHERE id = $2', [status, appointmentId]);
    refreshAdmin();
}

export async function rescheduleAction(appointmentId: number, slotStart: string): Promise<{ ok?: true; error?: string }> {
    await requireAdmin();
    await ensureReady();

    const stamp = new Date(slotStart);

    if (Number.isNaN(stamp.getTime()) || stamp.getTime() < Date.now()) {
        return { error: 'The new time is invalid or in the past.' };
    }

    try {
        // The UPDATE moves the row in one statement: its own old slot is vacated
        // and the new slot is claimed atomically; conflicts surface as 23505.
        await query(
            `UPDATE appointments SET slot_start = $1, status = 'confirmed', updated_at = NOW() WHERE id = $2`,
            [stamp, appointmentId],
        );

        refreshAdmin();

        return { ok: true };
    } catch (error) {
        if (typeof error === 'object' && error !== null && 'code' in error && (error as { code?: string }).code === '23505') {
            return { error: 'That time is already booked. Pick another slot.' };
        }

        return { error: 'Could not reschedule that slot.' };
    }
}

export async function createServiceAction(formData: FormData): Promise<{ error?: string }> {
    await requireAdmin();
    await ensureReady();

    const name = String(formData.get('name') ?? '').trim();
    const slug = String(formData.get('slug') ?? '').trim();
    const description = String(formData.get('description') ?? '').trim();
    const category = String(formData.get('category') ?? 'routine');
    const price = Number(formData.get('price_cents'));
    const duration = Number(formData.get('duration_minutes'));
    const summary = String(formData.get('answer_summary') ?? '').trim();

    if (!name || !slug || !description || !Number.isFinite(price) || price < 0 || !Number.isFinite(duration) || duration < 10) {
        return { error: 'Please fill every field with valid values.' };
    }

    try {
        await query(
            `INSERT INTO services (slug, name, description, answer_summary, category, price_cents, duration_minutes, new_patient_only, active, sort_order)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,TRUE,$9)`,
            [slug, name, description, summary, category, Math.round(price), Math.round(duration), formData.get('new_patient_only') === 'on', Math.round(Number(formData.get('sort_order') ?? 99))],
        );
    } catch (error) {
        if (typeof error === 'object' && error !== null && 'code' in error && (error as { code?: string }).code === '23505') {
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
    let index = 1;

    if (fields.price_cents !== undefined && fields.price_cents >= 0) {
        sets.push(`price_cents = $${index++}`);
        values.push(Math.round(fields.price_cents));
    }

    if (fields.duration_minutes !== undefined && fields.duration_minutes >= 10) {
        sets.push(`duration_minutes = $${index++}`);
        values.push(Math.round(fields.duration_minutes));
    }

    if (fields.answer_summary !== undefined) {
        sets.push(`answer_summary = $${index++}`);
        values.push(fields.answer_summary);
    }

    if (fields.active !== undefined) {
        sets.push(`active = $${index++}`);
        values.push(fields.active);
    }

    if (sets.length === 0) {
        return {};
    }

    sets.push('updated_at = NOW()');
    values.push(serviceId);

    await query(`UPDATE services SET ${sets.join(', ')} WHERE id = $${index}`, values);
    refreshAdmin();

    return { ok: true };
}

export async function createDentistAction(formData: FormData): Promise<{ error?: string }> {
    await requireAdmin();
    await ensureReady();

    const name = String(formData.get('name') ?? '').trim();
    const credentials = String(formData.get('credentials') ?? '').trim();
    const bio = String(formData.get('bio') ?? '').trim();
    const specialties = String(formData.get('specialties') ?? '')
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean)
        .slice(0, 6);

    if (!name || !credentials || !bio) {
        return { error: 'Name, credentials, and bio are required.' };
    }

    await query(
        `INSERT INTO dentists (name, credentials, bio, specialties, active, sort_order) VALUES ($1,$2,$3,$4::jsonb,TRUE,$5)`,
        [name, credentials, bio, JSON.stringify(specialties), Math.round(Number(formData.get('sort_order') ?? 10))],
    );

    refreshAdmin();

    return {};
}

export async function toggleDentistAction(dentistId: number, active: boolean): Promise<void> {
    await requireAdmin();
    await ensureReady();

    await query('UPDATE dentists SET active = $1, updated_at = NOW() WHERE id = $2', [active, dentistId]);
    refreshAdmin();
}

export async function deleteDentistAction(dentistId: number): Promise<{ ok?: true; error?: string }> {
    await requireAdmin();
    await ensureReady();

    const referenced = await query<{ count: string }>('SELECT COUNT(*)::text AS count FROM appointments WHERE dentist_id = $1', [dentistId]);

    if (referenced[0]?.count !== '0') {
        return { error: 'This provider has appointments on record and cannot be deleted. Deactivate instead.' };
    }

    await query('DELETE FROM dentists WHERE id = $1', [dentistId]);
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

    await query(
        'UPDATE clinic_hours SET opens_at_minutes = $1, closes_at_minutes = $2, closed = $3, updated_at = NOW() WHERE id = $4',
        [fields.opens_at_minutes, fields.closes_at_minutes, fields.closed, hourId],
    );
    refreshAdmin();

    return { ok: true };
}

export async function addHolidayAction(formData: FormData): Promise<{ error?: string }> {
    await requireAdmin();
    await ensureReady();

    const date = String(formData.get('date') ?? '');
    const label = String(formData.get('label') ?? '').trim();

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !label) {
        return { error: 'A valid date and label are required.' };
    }

    try {
        await query('INSERT INTO holiday_closures (date, label) VALUES ($1,$2) ON CONFLICT (date) DO UPDATE SET label = EXCLUDED.label', [date, label]);
    } catch {
        return { error: 'Could not add the closure.' };
    }

    refreshAdmin();

    return {};
}

export async function deleteHolidayAction(holidayId: number): Promise<void> {
    await requireAdmin();
    await ensureReady();

    await query('DELETE FROM holiday_closures WHERE id = $1', [holidayId]);
    refreshAdmin();
}
