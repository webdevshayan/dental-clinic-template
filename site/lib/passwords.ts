import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

/**
 * Password hashing + the seed credentials for the first admin account.
 * The admin user is created from environment configuration the first time
 * the database is provisioned; passwords are stored as `salt:hash` (scrypt).
 */

export const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? 'admin@brightsmiles.example';
export const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? 'demo-admin-2026';
export const ADMIN_NAME = process.env.ADMIN_NAME ?? 'Clinic owner';

export function hashPassword(password: string): string {
    const salt = randomBytes(16).toString('hex');
    const hash = scryptSync(password, salt, 64).toString('hex');

    return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
    const separator = stored.indexOf(':');

    if (separator <= 0) {
        return false;
    }

    const salt = stored.slice(0, separator);
    const hash = Buffer.from(stored.slice(separator + 1), 'hex');
    const expected = scryptSync(password, salt, 64);

    return hash.length === expected.length && timingSafeEqual(hash, expected);
}
