import Link from 'next/link';

import { logoutAction } from '@/app/portal/actions';
import { requirePatient } from '@/lib/auth';
import { ensureReady, query } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default async function PortalProfile() {
    const patient = await requirePatient();
    await ensureReady();

    const counts = await query<{ upcoming: number; total: number }>(
        `SELECT
            SUM(CASE WHEN status = 'confirmed' AND slot_start > ? THEN 1 ELSE 0 END) AS upcoming,
            COUNT(*) AS total
         FROM appointments WHERE patient_id = ?`,
        [new Date().toISOString(), patient.id],
    );

    return (
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-spruce">{patient.name}</h2>
            <p className="mt-1 text-sm text-zinc-600">
                {patient.email}
                {patient.phone ? ` · ${patient.phone}` : ''}
            </p>
            <dl className="mt-4 grid grid-cols-2 gap-4 text-sm">
                <div className="rounded-xl border border-zinc-100 bg-zinc-50 p-4">
                    <dt className="text-xs font-medium text-zinc-500">Upcoming visits</dt>
                    <dd className="mt-1 text-2xl font-bold text-spruce">{Number(counts[0]?.upcoming ?? 0)}</dd>
                </div>
                <div className="rounded-xl border border-zinc-100 bg-zinc-50 p-4">
                    <dt className="text-xs font-medium text-zinc-500">All-time visits</dt>
                    <dd className="mt-1 text-2xl font-bold text-spruce">{Number(counts[0]?.total ?? 0)}</dd>
                </div>
            </dl>
            <div className="mt-6 flex flex-wrap gap-3">
                <Link href="/book" className="rounded-full bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800">
                    Book a visit
                </Link>
                <form action={logoutAction}>
                    <button type="submit" className="rounded-full border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-50">
                        Sign out
                    </button>
                </form>
            </div>
        </div>
    );
}
