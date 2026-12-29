import { NextResponse } from 'next/server';

import { ensureReady, logNotification, query, run } from '@/lib/db';

export const dynamic = 'force-dynamic';

// Per-instance rate limit: 5 inquiries per minute per IP.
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

const TOPICS = ['general', 'insurance', 'emergency', 'billing'];

function makeRef(): string {
    return `INQ-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}

function clean(value: unknown, max: number): string {
    return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

export async function POST(request: Request) {
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';

    if (throttled(ip)) {
        return NextResponse.json(
            { error: 'Too many messages sent. Please wait a minute and try again.' },
            { status: 429, headers: { 'Retry-After': '60' } },
        );
    }

    let body: Record<string, unknown>;

    try {
        body = (await request.json()) as Record<string, unknown>;
    } catch {
        return NextResponse.json({ error: 'Invalid request body.' }, { status: 422 });
    }

    const name = clean(body.name, 120);
    const email = clean(body.email, 255);
    const phone = clean(body.phone, 40);
    const topic = TOPICS.includes(String(body.topic)) ? String(body.topic) : 'general';
    const message = clean(body.message, 2000);
    const errors: Record<string, string> = {};

    if (!name || /<[^>]*>/.test(name)) {
        errors.name = 'Please enter your name without markup.';
    }

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        errors.email = 'Please enter a valid email address.';
    }

    if (phone && !/^[\d\s()+.\-]{7,}$/.test(phone)) {
        errors.phone = 'Please enter a valid phone number.';
    }

    if (!message || message.length < 5) {
        errors.message = 'Please tell us how we can help (at least a few words).';
    }

    if (Object.keys(errors).length > 0) {
        return NextResponse.json({ errors }, { status: 422 });
    }

    await ensureReady();

    const ref = makeRef();

    await run(
        'INSERT INTO inquiries (ref, name, email, phone, topic, message) VALUES (?, ?, ?, ?, ?, ?)',
        [ref, name, email, phone, topic, message],
    );

    const rows = await query<{ id: number }>('SELECT id FROM inquiries WHERE ref = ?', [ref]);

    if (rows[0]) {
        await logNotification('inquiry_received', 'inquiry', Number(rows[0].id), `${topic} inquiry from ${name}`);
    }

    return NextResponse.json({ ok: true, ref }, { status: 201 });
}
