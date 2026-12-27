import { ensureReady, query } from './db';

/**
 * Booking engine rules mirrored from the Rust app's `src/actions/booking.rs`:
 * slots every 30 minutes, 60-minute minimum lead, 60-day booking window, holiday
 * and weekday-hour aware, and an atomic claim backed by the partial unique index
 * so two visitors can never win the same slot.
 */

export const SLOT_INTERVAL_MINUTES = 30;
export const MIN_LEAD_MINUTES = 60;
export const MAX_ADVANCE_DAYS = 60;

export interface Slot {
    /** UTC ISO string sent back when booking. */
    slot: string;
    label: string;
    time: string;
}

function clinicDayUtc(date: Date): string {
    // Clinic-local calendar day expressed as YYYY-MM-DD using America/Chicago.
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Chicago',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).formatToParts(date);
    const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '';

    return `${get('year')}-${get('month')}-${get('day')}`;
}

function minutesOfDayUtc(date: Date): number {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(date);
    const hour = Number(parts.find((part) => part.type === 'hour')?.value ?? '0');
    const minute = Number(parts.find((part) => part.type === 'minute')?.value ?? '0');

    return hour * 60 + minute;
}

/** A clinic-local wall-clock time on a clinic-local calendar day, as a UTC instant. */
function clinicInstant(day: string, minutes: number): Date {
    // Build from the clinic-local offset at noon to avoid DST edge parsing.
    const [year, month, date] = day.split('-').map(Number);
    const guess = new Date(Date.UTC(year, month - 1, date, 12, 0, 0));
    const offsetMinutes = minutesOfDayUtc(guess) - 12 * 60;
    const stamp = Date.UTC(year, month - 1, date, 0, minutes - offsetMinutes, 0);

    return new Date(stamp);
}

export async function availableSlots(serviceId: number, day: string): Promise<Slot[] | { error: string }> {
    await ensureReady();

    const services = await query<{ id: number; duration_minutes: number; active: boolean }>(
        'SELECT id, duration_minutes, active FROM services WHERE id = $1',
        [serviceId],
    );

    const service = services[0];

    if (!service || !service.active) {
        return { error: 'This service is not currently offered.' };
    }

    const now = new Date();
    const today = clinicDayUtc(now);
    const horizon = new Date(now);

    horizon.setDate(horizon.getDate() + MAX_ADVANCE_DAYS);

    if (day < today || day > clinicDayUtc(horizon)) {
        return { error: 'That day is outside the 60-day booking window.' };
    }

    const holiday = await query<{ date: string }>('SELECT date::text AS date FROM holiday_closures WHERE date = $1', [day]);

    if (holiday.length > 0) {
        return [];
    }

    const weekday = new Date(`${day}T12:00:00Z`).getUTCDay();
    const hoursRows = await query<{ opens_at_minutes: number; closes_at_minutes: number; closed: boolean }>(
        'SELECT opens_at_minutes, closes_at_minutes, closed FROM clinic_hours WHERE weekday = $1',
        [weekday],
    );
    const hours = hoursRows[0];

    if (!hours || hours.closed) {
        return [];
    }

    const duration = service.duration_minutes;
    const earliest = new Date(now.getTime() + MIN_LEAD_MINUTES * 60_000);
    const takenRows = await query<{ slot_start: Date }>(
        `SELECT slot_start FROM appointments
         WHERE status IN ('confirmed', 'completed')
           AND slot_start >= $1 AND slot_start < $2`,
        [clinicInstant(day, hours.opens_at_minutes), clinicInstant(day, hours.closes_at_minutes)],
    );
    const taken = new Set(takenRows.map((row) => new Date(row.slot_start).toISOString()));

    const slots: Slot[] = [];

    for (let minute = hours.opens_at_minutes; minute + duration <= hours.closes_at_minutes; minute += SLOT_INTERVAL_MINUTES) {
        const start = clinicInstant(day, minute);

        if (start < earliest) {
            continue;
        }

        if (taken.has(start.toISOString())) {
            continue;
        }

        slots.push({
            slot: start.toISOString(),
            label: new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', weekday: 'long', month: 'long', day: 'numeric' }).format(start),
            time: new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', hour: 'numeric', minute: '2-digit' }).format(start),
        });
    }

    return slots;
}

export interface NewPatient {
    name: string;
    phone: string;
    email: string;
    patientType: 'new' | 'returning';
    paymentOption: 'insurance' | 'self_pay';
    insuranceCarrier: string | null;
    insuranceMemberId: string | null;
    notes: string | null;
}

export async function claimSlot(
    serviceId: number,
    slotStart: string,
    patient: NewPatient,
): Promise<{ ok: true; appointmentId: number } | { ok: false; error: string }> {
    await ensureReady();

    const services = await query<{ id: number; active: boolean; duration_minutes: number }>(
        'SELECT id, active, duration_minutes FROM services WHERE id = $1',
        [serviceId],
    );

    const service = services[0];

    if (!service || !service.active) {
        return { ok: false, error: 'The selected service is not currently offered.' };
    }

    const slot = new Date(slotStart);

    if (Number.isNaN(slot.getTime())) {
        return { ok: false, error: 'The selected time is invalid. Please pick a slot again.' };
    }

    const now = new Date();
    const earliest = new Date(now.getTime() + MIN_LEAD_MINUTES * 60_000);
    const horizon = new Date(now);

    horizon.setDate(horizon.getDate() + MAX_ADVANCE_DAYS);

    if (slot.getTime() < earliest.getTime()) {
        return { ok: false, error: 'The selected time is in the past or too soon. Please pick an upcoming slot.' };
    }

    if (slot.getTime() > horizon.getTime()) {
        return { ok: false, error: 'The selected time is too far ahead. Bookings open 60 days out.' };
    }

    // The partial unique index makes the insert itself the arbiter under
    // concurrent traffic: the losing insert gets SQLSTATE 23505.
    try {
        const result = await query<{ id: number }>(
            `INSERT INTO appointments
                (service_id, patient_name, patient_phone, patient_email, patient_type, payment_option, insurance_carrier, insurance_member_id, notes, slot_start, status)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'confirmed')
             RETURNING id`,
            [
                serviceId,
                patient.name,
                patient.phone,
                patient.email,
                patient.patientType,
                patient.paymentOption,
                patient.insuranceCarrier,
                patient.insuranceMemberId,
                patient.notes,
                slot,
            ],
        );

        return { ok: true, appointmentId: result[0].id };
    } catch (error) {
        if (typeof error === 'object' && error !== null && 'code' in error && (error as { code?: string }).code === '23505') {
            return { ok: false, error: 'That time was just booked. Please choose another slot.' };
        }

        return { ok: false, error: 'Booking failed. Please try again.' };
    }
}
