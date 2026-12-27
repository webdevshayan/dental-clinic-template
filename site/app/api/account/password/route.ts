import { NextResponse } from 'next/server';

/**
 * Deliberately refuses account mutation while the template runs in demo mode.
 * The endpoint exists so the lock is explicit and testable rather than implied
 * by absence — mirroring the Rust app's `admin::account_locks`.
 */
export async function POST() {
    return NextResponse.json({ error: 'Demo mode is read-only for accounts.' }, { status: 403 });
}
