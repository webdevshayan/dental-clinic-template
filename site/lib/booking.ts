import { randomBytes } from 'node:crypto';

import { ensureReady, logNotification, query, run } from './db';

/**
 * Booking engine rules: slots every 30 minutes on a grid in the clinic's time
 * zone (America/Chicago), 60-minute minimum lead, 60-day booking window,
 * weekday hours, holiday closures. `claimSlot` re-validates everything the UI
 * showed — grid alignment, hours, holiday, lead time, horizon, per-dentist
 * overlap — before an atomic insert backed by a partial unique index on
 * (dentist_id, slot_start) for active appointments. Two providers can book the
 * same time; one provider can never be double-booked.
 */

export const SLOT_INTERVAL_MINUTES = 30;
export const MIN_LEAD_MINUTES = 60;
export const MAX_ADVANCE_DAYS = 60;

const CLINIC_TZ = 'America/Chicago';

export interface Slot {
    /** UTC ISO string sent back when booking. */
    slot: string;
    label: string;
    time: string;
    /** Which dentist covers this slot (chosen when "any" was requested). */
    dentist_id: number;
}

interface ClinicHoursRow {
    weekday: number;
    opens_at_minutes: number;
    closes_at_minutes: number;
    closed: boolean;
}

function clinicDayUtc(date: Date): string {
    // Clinic-local calendar day expressed as YYYY-MM-DD.
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: CLINIC_TZ,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).formatToParts(date);
    const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '';

    return `${get('year')}-${get('month')}-${get('day')}`;
}

function minutesOfDayUtc(date: Date): number {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: CLINIC_TZ, hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(date);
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

export function clinicDayBoundaries(day: string): { start: Date; end: Date } {
    return { start: clinicInstant(day, 0), end: clinicInstant(day, 24 * 60) };
}

function isIsoInstant(value: string): boolean {
    return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(value);
}

export function makeConfirmationCode(): string {
    const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    const bytes = randomBytes(8);
    let code = '';

    for (const byte of bytes) {
        code += alphabet[byte % alphabet.length];
    }

    return code;
}

export interface SlotValidation {
    ok: true;
    day: string;
    weekday: number;
    minute: number;
    hours: ClinicHoursRow;
    start: Date;
}
export interface SlotRejection {
    ok: false;
    error: string;
}

/**
 * Validate a candidate slot start against every clinic rule. This is the
 * server-side authority — the funnel UI is not trusted (the old template
 * accepted any timestamp within the booking horizon, including closed days
 * and 3 AM).
 */
export async function validateSlot(serviceId: number, slotStart: string): Promise<SlotValidation | SlotRejection> {
    if (!isIsoInstant(slotStart)) {
        return { ok: false, error: 'The selected time is invalid. Please pick a slot again.' };
    }

    const start = new Date(slotStart);

    if (Number.isNaN(start.getTime())) {
        return { ok: false, error: 'The selected time is invalid. Please pick a slot again.' };
    }

    const services = await query<{ id: number; duration_minutes: number; active: number }>('SELECT id, duration_minutes, active FROM services WHERE id = ?', [serviceId]);
    const service = services[0];

    if (!service || service.active !== 1) {
        return { ok: false, error: 'This service is not currently offered.' };
    }

    const now = new Date();
    const day = clinicDayUtc(start);
    const today = clinicDayUtc(now);
    const horizon = new Date(now);

    horizon.setDate(horizon.getDate() + MAX_ADVANCE_DAYS);

    if (day < today) {
        return { ok: false, error: 'The selected time is in the past. Please pick an upcoming slot.' };
    }

    if (day > clinicDayUtc(horizon)) {
        return { ok: false, error: 'The selected time is too far ahead. Bookings open 60 days out.' };
    }

    const holiday = await query<{ date: string }>('SELECT date FROM holiday_closures WHERE date = ?', [day]);

    if (holiday.length > 0) {
        return { ok: false, error: 'The clinic is closed that day. Please pick another day.' };
    }

    const weekday = new Date(`${day}T12:00:00Z`).getUTCDay();
    const hoursRows = await query<{ opens_at_minutes: number; closes_at_minutes: number; closed: number }>('SELECT opens_at_minutes, closes_at_minutes, closed FROM clinic_hours WHERE weekday = ?', [weekday]);
    const hoursRow = hoursRows[0];

    if (!hoursRow || hoursRow.closed === 1) {
        return { ok: false, error: 'The clinic is closed that day. Please pick another day.' };
    }

    const minute = minutesOfDayUtc(start);

    if (minute % SLOT_INTERVAL_MINUTES !== 0) {
        return { ok: false, error: 'Appointments start on the hour or half hour. Please pick a slot from the grid.' };
    }

    if (minute < hoursRow.opens_at_minutes || minute >= hoursRow.closes_at_minutes) {
        return { ok: false, error: 'That time is outside our opening hours that day. Please pick another slot.' };
    }

    const earliest = new Date(now.getTime() + MIN_LEAD_MINUTES * 60_000);

    if (start.getTime() < earliest.getTime()) {
        return { ok: false, error: 'The selected time is too soon. Slots need at least an hour of lead time — please pick a later one.' };
    }

    return {
        ok: true,
        day,
        weekday,
        minute,
        hours: {
            weekday,
            opens_at_minutes: hoursRow.opens_at_minutes,
            closes_at_minutes: hoursRow.closes_at_minutes,
            closed: false,
        },
        start,
    };
}

/** True when [start, start + duration] overlaps an active appointment of the dentist. */
export async function dentistBusy(dentistId: number, start: Date, durationMinutes: number, excludeAppointmentId?: number): Promise<boolean> {
    const windowStart = new Date(start.getTime() - 12 * 60 * 60_000);
    const windowEnd = new Date(start.getTime() + durationMinutes * 60_000 + 12 * 60 * 60_000);
    const rows = await query<{ id: number; slot_start: string; duration: number }>(
        `SELECT a.id, a.slot_start, s.duration_minutes AS duration
         FROM appointments a JOIN services s ON s.id = a.service_id
         WHERE a.dentist_id = ? AND a.status IN ('confirmed', 'completed')
           AND a.slot_start >= ? AND a.slot_start <= ?
           ${excludeAppointmentId ? 'AND a.id != ?' : ''}`,
        excludeAppointmentId ? [dentistId, windowStart.toISOString(), windowEnd.toISOString(), excludeAppointmentId] : [dentistId, windowStart.toISOString(), windowEnd.toISOString()],
    );

    const end = start.getTime() + durationMinutes * 60_000;

    return rows.some((row) => {
        const otherStart = new Date(row.slot_start).getTime();
        const otherEnd = otherStart + row.duration * 60_000;

        return otherStart < end && otherEnd > start.getTime();
    });
}

async function firstFreeDentist(start: Date, durationMinutes: number, excludeAppointmentId?: number): Promise<number | null> {
    const dentists = await query<{ id: number }>('SELECT id FROM dentists WHERE active = 1 ORDER BY sort_order');

    for (const dentist of dentists) {
        if (!(await dentistBusy(dentist.id, start, durationMinutes, excludeAppointmentId))) {
            return dentist.id;
        }
    }

    return null;
}

export async function availableSlots(serviceId: number, day: string, dentistId?: number | null): Promise<Slot[] | { error: string }> {
    await ensureReady();

    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) {
        return { error: 'Invalid date.' };
    }

    const services = await query<{ id: number; duration_minutes: number; active: number }>('SELECT id, duration_minutes, active FROM services WHERE id = ?', [serviceId]);
    const service = services[0];

    if (!service || service.active !== 1) {
        return { error: 'This service is not currently offered.' };
    }

    const now = new Date();
    const today = clinicDayUtc(now);
    const horizon = new Date(now);

    horizon.setDate(horizon.getDate() + MAX_ADVANCE_DAYS);

    if (day < today || day > clinicDayUtc(horizon)) {
        return { error: 'That day is outside the 60-day booking window.' };
    }

    const holiday = await query<{ date: string }>('SELECT date FROM holiday_closures WHERE date = ?', [day]);

    if (holiday.length > 0) {
        return [];
    }

    const weekday = new Date(`${day}T12:00:00Z`).getUTCDay();
    const hoursRows = await query<{ opens_at_minutes: number; closes_at_minutes: number; closed: number }>('SELECT opens_at_minutes, closes_at_minutes, closed FROM clinic_hours WHERE weekday = ?', [weekday]);
    const hours = hoursRows[0];

    if (!hours || hours.closed === 1) {
        return [];
    }

    const duration = service.duration_minutes;
    const earliest = new Date(now.getTime() + MIN_LEAD_MINUTES * 60_000);
    const candidates = dentistId
        ? [{ id: dentistId }]
        : await query<{ id: number }>('SELECT id FROM dentists WHERE active = 1 ORDER BY sort_order');

    const slots: Slot[] = [];

    for (let minute = hours.opens_at_minutes; minute + duration <= hours.closes_at_minutes; minute += SLOT_INTERVAL_MINUTES) {
        const start = clinicInstant(day, minute);

        if (start < earliest) {
            continue;
        }

        for (const candidate of candidates) {
            if (await dentistBusy(candidate.id, start, duration)) {
                continue;
            }

            slots.push({
                slot: start.toISOString(),
                label: new Intl.DateTimeFormat('en-US', { timeZone: CLINIC_TZ, weekday: 'long', month: 'long', day: 'numeric' }).format(start),
                time: new Intl.DateTimeFormat('en-US', { timeZone: CLINIC_TZ, hour: 'numeric', minute: '2-digit' }).format(start),
                dentist_id: candidate.id,
            });

            break;
        }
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

function isUniqueViolation(error: unknown): boolean {
    return typeof error === 'object' && error !== null && String((error as { message?: string }).message).includes('UNIQUE constraint failed');
}

export interface ClaimResult {
    ok: true;
    appointmentId: number;
    confirmationCode: string;
    dentistId: number;
}
export interface ClaimFailure {
    ok: false;
    error: string;
}

export async function claimSlot(
    serviceId: number,
    slotStart: string,
    patient: NewPatient,
    preferredDentistId?: number | null,
): Promise<ClaimResult | ClaimFailure> {
    await ensureReady();

    const validation = await validateSlot(serviceId, slotStart);

    if (!validation.ok) {
        return { ok: false, error: validation.error };
    }

    const services = await query<{ id: number; duration_minutes: number }>('SELECT id, duration_minutes FROM services WHERE id = ?', [serviceId]);
    const duration = services[0]?.duration_minutes ?? 30;

    // Resolve the dentist: a preferred provider must be active and free;
    // "any" takes the first free provider. Busy-ness is runtime-aware, the
    // unique index is the final arbiter under concurrent traffic.
    let dentistId: number | null = null;

    if (preferredDentistId) {
        const dentist = await query<{ id: number; active: number }>('SELECT id, active FROM dentists WHERE id = ?', [preferredDentistId]);

        if (!dentist[0] || dentist[0].active !== 1) {
            return { ok: false, error: 'That provider is not available. Please pick another one or choose "Any available".' };
        }

        if (await dentistBusy(preferredDentistId, validation.start, duration)) {
            return { ok: false, error: 'That provider is already booked at that time. Please pick another slot or provider.' };
        }

        dentistId = preferredDentistId;
    } else {
        dentistId = await firstFreeDentist(validation.start, duration);
    }

    if (dentistId === null) {
        return { ok: false, error: 'All providers are booked at that time. Please try another slot.' };
    }

    const patients = await query<{ id: number }>('SELECT id FROM patients WHERE lower(email) = lower(?)', [patient.email]);
    const patientId = patients[0]?.id ?? null;
    const code = makeConfirmationCode();

    try {
        const result = await query<{ id: number }>(
            `INSERT INTO appointments
                (service_id, dentist_id, patient_id, patient_name, patient_phone, patient_email, patient_type, payment_option,
                 insurance_carrier, insurance_member_id, notes, slot_start, status, confirmation_code)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed', ?)
             RETURNING id`,
            [
                serviceId,
                dentistId,
                patientId,
                patient.name,
                patient.phone,
                patient.email,
                patient.patientType,
                patient.paymentOption,
                patient.insuranceCarrier,
                patient.insuranceMemberId,
                patient.notes,
                validation.start.toISOString(),
                code,
            ],
        );

        const appointmentId = Number(result[0].id);

        await logNotification(
            'booking_confirmation',
            'appointment',
            appointmentId,
            `Confirmed ${patient.name} · code ${code}`,
        );

        return { ok: true, appointmentId, confirmationCode: code, dentistId };
    } catch (error) {
        if (isUniqueViolation(error) && !preferredDentistId) {
            // Another visitor claimed this dentist's slot microseconds earlier —
            // retry once with the next free provider.
            const fallback = await firstFreeDentist(validation.start, duration);

            if (fallback !== null) {
                return claimSlotWithDentist(serviceId, slotStart, patient, fallback);
            }
        }

        if (isUniqueViolation(error)) {
            return { ok: false, error: 'That time was just booked. Please choose another slot.' };
        }

        return { ok: false, error: 'Booking failed. Please try again.' };
    }
}

async function claimSlotWithDentist(serviceId: number, slotStart: string, patient: NewPatient, dentistId: number): Promise<ClaimResult | ClaimFailure> {
    const services = await query<{ id: number; duration_minutes: number }>('SELECT id, duration_minutes FROM services WHERE id = ?', [serviceId]);
    const duration = services[0]?.duration_minutes ?? 30;
    const validation = await validateSlot(serviceId, slotStart);

    if (!validation.ok) {
        return { ok: false, error: validation.error };
    }

    const patients = await query<{ id: number }>('SELECT id FROM patients WHERE lower(email) = lower(?)', [patient.email]);
    const patientId = patients[0]?.id ?? null;
    const code = makeConfirmationCode();

    try {
        const result = await query<{ id: number }>(
            `INSERT INTO appointments
                (service_id, dentist_id, patient_id, patient_name, patient_phone, patient_email, patient_type, payment_option,
                 insurance_carrier, insurance_member_id, notes, slot_start, status, confirmation_code)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed', ?)
             RETURNING id`,
            [
                serviceId,
                dentistId,
                patientId,
                patient.name,
                patient.phone,
                patient.email,
                patient.patientType,
                patient.paymentOption,
                patient.insuranceCarrier,
                patient.insuranceMemberId,
                patient.notes,
                validation.start.toISOString(),
                code,
            ],
        );

        const appointmentId = Number(result[0].id);

        await logNotification('booking_confirmation', 'appointment', appointmentId, `Confirmed ${patient.name} · code ${code}`);

        return { ok: true, appointmentId, confirmationCode: code, dentistId };
    } catch (error) {
        if (isUniqueViolation(error)) {
            return { ok: false, error: 'That time was just booked. Please choose another slot.' };
        }

        return { ok: false, error: 'Booking failed. Please try again.' };
    }
}

export interface RescheduleResult {
    ok: true;
}
export interface RescheduleFailure {
    ok: false;
    error: string;
}

/** Move an appointment (admin): full slot validation, self-excluded overlap check, unique-index arbiter. */
export async function rescheduleAppointment(appointmentId: number, slotStart: string): Promise<RescheduleResult | RescheduleFailure> {
    await ensureReady();

    const rows = await query<{ id: number; service_id: number; dentist_id: number | null }>('SELECT id, service_id, dentist_id FROM appointments WHERE id = ?', [appointmentId]);
    const appointment = rows[0];

    if (!appointment) {
        return { ok: false, error: 'Appointment not found.' };
    }

    const validation = await validateSlot(appointment.service_id, slotStart);

    if (!validation.ok) {
        return { ok: false, error: validation.error };
    }

    const services = await query<{ id: number; duration_minutes: number }>('SELECT id, duration_minutes FROM services WHERE id = ?', [appointment.service_id]);
    const duration = services[0]?.duration_minutes ?? 30;

    let dentistId = appointment.dentist_id;

    if (dentistId && (await dentistBusy(dentistId, validation.start, duration, appointmentId))) {
        const fallback = await firstFreeDentist(validation.start, duration, appointmentId);

        if (fallback === null) {
            return { ok: false, error: 'That time is already booked for every provider. Pick another slot.' };
        }

        dentistId = fallback;
    }

    try {
        await run(`UPDATE appointments SET slot_start = ?, dentist_id = ?, status = 'confirmed', updated_at = datetime('now') WHERE id = ?`, [
            validation.start.toISOString(),
            dentistId,
            appointmentId,
        ]);
        await logNotification('appointment_rescheduled', 'appointment', appointmentId, `Moved to ${validation.start.toISOString()}`);

        return { ok: true };
    } catch (error) {
        if (isUniqueViolation(error)) {
            return { ok: false, error: 'That time is already booked. Pick another slot.' };
        }

        return { ok: false, error: 'Could not reschedule that slot.' };
    }
}
