import { NextResponse } from 'next/server';

/**
 * Deliberately refuses account mutation while the template runs in demo mode
 * (same lock as the password endpoint).
 */
export async function POST() {
    return NextResponse.json({ error: 'Demo mode is read-only for accounts.' }, { status: 403 });
}
