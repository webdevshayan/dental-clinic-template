import { NextResponse } from 'next/server';

import { signInDemoAdmin } from '@/lib/auth';
import { DEMO_MODE } from '@/lib/facts';

export const dynamic = 'force-dynamic';

// Simple per-instance throttle: 10 demo logins per minute per IP.
const hits = new Map<string, number[]>();

function throttled(ip: string): boolean {
    const now = Date.now();
    const recent = (hits.get(ip) ?? []).filter((stamp) => now - stamp < 60_000);

    recent.push(now);
    hits.set(ip, recent);

    return recent.length > 10;
}

/** One-click demo login: credentials come from configuration, never the request. */
export async function POST(request: Request) {
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';

    if (throttled(ip)) {
        return NextResponse.json({ error: 'Too many attempts.' }, { status: 429, headers: { 'Retry-After': '60' } });
    }

    if (!DEMO_MODE) {
        return NextResponse.json({ error: 'Demo mode is off.' }, { status: 403 });
    }

    await signInDemoAdmin();

    return NextResponse.redirect(new URL('/admin/dashboard', request.url), { status: 303 });
}
