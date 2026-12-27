import { NextResponse } from 'next/server';

import { recordEvent } from '@/lib/reset';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
    let body: { name?: string; properties?: Record<string, unknown>; ai_referrer?: string | null };

    try {
        body = (await request.json()) as typeof body;
    } catch {
        return NextResponse.json({ ok: false }, { status: 422 });
    }

    const name = typeof body.name === 'string' ? body.name.slice(0, 80) : '';

    if (!name) {
        return NextResponse.json({ ok: false }, { status: 422 });
    }

    await recordEvent(name, body.properties ?? {}, body.ai_referrer ?? null);

    return NextResponse.json({ ok: true });
}
