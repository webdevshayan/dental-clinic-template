import { NextResponse } from 'next/server';

import { claimSlot } from '@/lib/booking';

export const dynamic = 'force-dynamic';

// Per-instance rate limit: 10 booking requests per minute per IP.
const WINDOW_MS = 60_000;
const LIMIT = 10;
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

function clean(value: unknown, max: number): string | null {
    if (typeof value !== 'string') {
        return null;
    }

    const trimmed = value.trim().slice(0, max);

    return trimmed || null;
}

export async function POST(request: Request) {
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';

    if (throttled(ip)) {
        return NextResponse.json(
            { error: 'Too many booking attempts. Please wait a minute and try again.' },
            { status: 429, headers: { 'Retry-After': '60' } },
        );
    }

    let body: Record<string, unknown>;

    try {
        body = (await request.json()) as Record<string, unknown>;
    } catch {
        return NextResponse.json({ error: 'Invalid request body.' }, { status: 422 });
    }

    const name = typeof body.patient_name === 'string' ? body.patient_name.trim() : '';
    const phone = typeof body.patient_phone === 'string' ? body.patient_phone.trim() : '';
    const email = typeof body.patient_email === 'string' ? body.patient_email.trim() : '';
    const errors: Record<string, string> = {};

    if (!name) {
        errors.patient_name = 'Your name is required.';
    } else if (name.length > 120 || /<[^>]*>/.test(name)) {
        errors.patient_name = 'Please enter a plain name without markup.';
    }

    if (!phone || phone.length > 40) {
        errors.patient_phone = 'A phone number is required.';
    } else if (!/^[\d\s()+.\-]{7,}$/.test(phone)) {
        errors.patient_phone = 'Please enter a valid phone number.';
    }

    if (!email || email.length > 255) {
        errors.patient_email = 'An email address is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        errors.patient_email = 'Please enter a valid email address.';
    }

    if (Object.keys(errors).length > 0) {
        return NextResponse.json({ errors }, { status: 422 });
    }

    const serviceId = Number(body.service_id);
    const slotStart = typeof body.slot_start === 'string' ? body.slot_start : '';
    const patientType = body.patient_type === 'returning' ? 'returning' : 'new';
    const paymentOption = body.payment_option === 'self_pay' ? 'self_pay' : 'insurance';
    const dentistId = Number.isInteger(Number(body.dentist_id)) && Number(body.dentist_id) > 0 ? Number(body.dentist_id) : null;

    const result = await claimSlot(serviceId, slotStart, {
        name,
        phone,
        email,
        patientType,
        paymentOption,
        insuranceCarrier: clean(body.insurance_carrier, 120),
        insuranceMemberId: clean(body.insurance_member_id, 120),
        notes: clean(body.notes, 1000),
    }, dentistId);

    if (!result.ok) {
        return NextResponse.json({ error: result.error }, { status: 422 });
    }

    const appointment = await (async () => {
        const { query } = await import('@/lib/db');
        const rows = await query<{ id: number; service: string; price_cents: number; dentist: string | null }>(
            `SELECT a.id, a.confirmation_code, s.name AS service, s.price_cents, d.name AS dentist
             FROM appointments a
             JOIN services s ON s.id = a.service_id
             LEFT JOIN dentists d ON d.id = a.dentist_id
             WHERE a.id = ?`,
            [result.appointmentId],
        );

        return rows[0];
    })();

    return NextResponse.json(
        { ...appointment, confirmation_code: result.confirmationCode },
        { status: 201 },
    );
}
