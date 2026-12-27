import { createHmac, timingSafeEqual } from 'node:crypto';

import { cookies } from 'next/headers';

import { DEMO_ADMIN, DEMO_MODE } from './facts';

/**
 * Demo-only admin auth: the seeded credentials from configuration sign an HMAC
 * cookie. The Rust app uses the framework session guard; this mirror keeps the
 * same demo guarantee — credentials come from config, never from the request,
 * and cannot be changed while DEMO_MODE is on.
 */

const COOKIE = 'admin_session';

function secret(): string {
    return process.env.APP_SECRET ?? 'dental-clinic-template-demo-secret';
}

function sign(email: string): string {
    return createHmac('sha256', secret()).update(email).digest('hex');
}

export async function signInDemoAdmin(): Promise<void> {
    const store = await cookies();

    store.set(COOKIE, `${DEMO_ADMIN.email}:${sign(DEMO_ADMIN.email)}`, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 60 * 60 * 12,
    });
}

export async function signOutAdmin(): Promise<void> {
    (await cookies()).delete(COOKIE);
}

export async function adminEmail(): Promise<string | null> {
    const store = await cookies();
    const raw = store.get(COOKIE)?.value;

    if (!raw) {
        return null;
    }

    const separator = raw.lastIndexOf(':');

    if (separator < 0) {
        return null;
    }

    const email = raw.slice(0, separator);
    const signature = Buffer.from(raw.slice(separator + 1), 'hex');
    const expected = Buffer.from(sign(email), 'hex');

    return signature.length === expected.length && timingSafeEqual(signature, expected) ? email : null;
}

export function checkCredentials(email: string, password: string): boolean {
    return DEMO_MODE && email === DEMO_ADMIN.email && password === DEMO_ADMIN.password;
}

/** Server-component guard: redirects guests to the admin login page. */
export async function requireAdmin(): Promise<string> {
    const email = await adminEmail();

    if (!email) {
        const { redirect } = await import('next/navigation');

        redirect('/admin/login');
    }

    return email as string;
}

