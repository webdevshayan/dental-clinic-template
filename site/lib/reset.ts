import { reseedDemoAppointments } from './db';
import { DEMO_MODE } from './facts';

/**
 * Hourly demo reset, run by Vercel Cron (`/api/cron/reset-hourly`). Wipes
 * appointments, re-seeds canonical demo content, and stamps demo_states —
 * matching the Rust app's `actions::demo_reset`. All writes run in one
 * transaction so visitors never see a half-reset clinic.
 */
export async function resetDemoData(): Promise<{ skipped: boolean } | { ok: true }> {
    if (!DEMO_MODE) {
        return { skipped: true };
    }

    const { Pool } = await import('pg');
    const pool = new Pool({
        connectionString: process.env.DATABASE_URL,
        max: 1,
        ssl: process.env.DATABASE_URL?.includes('localhost') || process.env.DATABASE_URL?.includes('127.0.0.1') ? undefined : { rejectUnauthorized: false },
    });

    try {
        await pool.query('BEGIN');
        await reseedDemoAppointments({
            query: async (text, values) => (await pool.query(text, values)).rows,
        });
        await pool.query('COMMIT');

        return { ok: true };
    } catch (error) {
        await pool.query('ROLLBACK');

        throw error;
    } finally {
        await pool.end();
    }
}

export async function recordEvent(name: string, properties: Record<string, unknown>, aiReferrer: string | null): Promise<void> {
    const { ensureReady, query } = await import('./db');

    await ensureReady();
    await query('INSERT INTO analytics_events (name, properties, ai_referrer) VALUES ($1,$2::jsonb,$3)', [
        name,
        JSON.stringify(properties),
        aiReferrer,
    ]);
}
