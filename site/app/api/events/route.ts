import { NextResponse } from 'next/server';

import { ensureReady, run } from '@/lib/db';

export const dynamic = 'force-dynamic';

// Per-instance rate limit: 30 events per minute per IP.
const WINDOW_MS = 60_000;
const LIMIT = 30;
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

export async function POST(request: Request) {
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';

    if (throttled(ip)) {
        return NextResponse.json({ ok: false }, { status: 429, headers: { 'Retry-After': '60' } });
    }

    let body: { name?: string; properties?: Record<string, unknown>; ai_referrer?: string | null };

    try {
        body = (await request.json()) as typeof body;
    } catch {
        return NextResponse.json({ ok: false }, { status: 422 });
    }

    const name = typeof body.name === 'string' ? body.name.slice(0, 40) : '';

    if (!name) {
        return NextResponse.json({ ok: false }, { status: 422 });
    }

    await ensureReady();

    // Bound what we store: the beacon is unauthenticated, so payload size is
    // capped and never trusted beyond a small envelope.
    const properties = JSON.stringify(body.properties ?? {}).slice(0, 2000);
    const aiReferrer = typeof body.ai_referrer === 'string' ? body.ai_referrer.slice(0, 200) : null;

    await run('INSERT INTO analytics_events (name, properties, ai_referrer) VALUES (?, ?, ?)', [name, properties, aiReferrer]);

    return NextResponse.json({ ok: true });
}
