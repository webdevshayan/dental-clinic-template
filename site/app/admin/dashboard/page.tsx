import type { Metadata } from 'next';

import { AdminChrome } from '@/components/admin';
import { requireAdmin } from '@/lib/auth';
import { ensureReady, query } from '@/lib/db';
import { priceLabel } from '@/lib/facts';

export const metadata: Metadata = {
    title: 'Admin · Dashboard',
    robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

interface Row {
    id: number;
    patient_name: string;
    patient_phone: string;
    patient_type: string;
    status: string;
    slot_start: Date;
    service_name: string | null;
}

const STATUS_STYLES: Record<string, string> = {
    confirmed: 'bg-teal-50 text-teal-800',
    completed: 'bg-zinc-100 text-zinc-700',
    no_show: 'bg-red-50 text-red-700',
    cancelled: 'bg-amber-50 text-amber-800',
};

export default async function AdminDashboard() {
    const email = await requireAdmin();
    await ensureReady();

    const [{ today_count, upcoming_count, pending_new_patients, estimated_week_revenue_cents, no_show_count }, recent] = await Promise.all([
        (async () => {
            const rows = await query<{
                today_count: string;
                upcoming_count: string;
                pending_new_patients: string;
                estimated_week_revenue_cents: string;
                no_show_count: string;
            }>(
                `SELECT
                    COUNT(*) FILTER (WHERE (slot_start AT TIME ZONE 'America/Chicago')::date = (NOW() AT TIME ZONE 'America/Chicago')::date) FILTER (WHERE status IN ('confirmed','completed'))::text AS today_count,
                    COUNT(*) FILTER (WHERE slot_start > NOW() AND slot_start < NOW() + INTERVAL '7 days' AND status IN ('confirmed','completed'))::text AS upcoming_count,
                    COUNT(*) FILTER (WHERE slot_start > NOW() AND patient_type = 'new' AND status = 'confirmed')::text AS pending_new_patients,
                    COALESCE(SUM(s.price_cents) FILTER (WHERE a.slot_start > NOW() AND a.slot_start < NOW() + INTERVAL '7 days' AND a.status IN ('confirmed','completed')), 0)::text AS estimated_week_revenue_cents,
                    COUNT(*) FILTER (WHERE a.status = 'no_show')::text AS no_show_count
                 FROM appointments a JOIN services s ON s.id = a.service_id`,
            );

            return {
                today_count: Number(rows[0]?.today_count ?? 0),
                upcoming_count: Number(rows[0]?.upcoming_count ?? 0),
                pending_new_patients: Number(rows[0]?.pending_new_patients ?? 0),
                estimated_week_revenue_cents: Number(rows[0]?.estimated_week_revenue_cents ?? 0),
                no_show_count: Number(rows[0]?.no_show_count ?? 0),
            };
        })(),
        query<Row>(
            `SELECT a.id, a.patient_name, a.patient_phone, a.patient_type, a.status, a.slot_start, s.name AS service_name
             FROM appointments a LEFT JOIN services s ON s.id = a.service_id
             ORDER BY a.slot_start DESC LIMIT 25`,
        ),
    ]);

    const cards = [
        { label: 'Today', value: String(today_count) },
        { label: 'Next 7 days', value: String(upcoming_count) },
        { label: 'New patients to confirm', value: String(pending_new_patients) },
        { label: 'Est. week revenue', value: priceLabel(estimated_week_revenue_cents) },
        { label: 'No-shows (all time)', value: String(no_show_count) },
    ];

    return (
        <AdminChrome email={email} title="Clinic dashboard">
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
                {cards.map((card) => (
                    <div key={card.label} className="rounded-2xl border border-zinc-200 bg-white p-4">
                        <p className="text-xs font-medium text-zinc-500">{card.label}</p>
                        <p className="mt-2 text-2xl font-bold text-zinc-900">{card.value}</p>
                    </div>
                ))}
            </div>

            <h2 className="mt-10 text-sm font-semibold text-zinc-700">Latest bookings</h2>
            <div className="mt-3 overflow-x-auto rounded-2xl border border-zinc-200 bg-white">
                <table className="min-w-full divide-y divide-zinc-100 text-sm">
                    <thead className="bg-zinc-50 text-left text-xs font-semibold text-zinc-500">
                        <tr>
                            <th className="px-4 py-3">When</th>
                            <th className="px-4 py-3">Patient</th>
                            <th className="px-4 py-3">Service</th>
                            <th className="px-4 py-3">Type</th>
                            <th className="px-4 py-3">Status</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                        {recent.map((appointment) => (
                            <tr key={appointment.id}>
                                <td className="whitespace-nowrap px-4 py-3 text-zinc-700">
                                    {new Intl.DateTimeFormat('en-US', {
                                        timeZone: 'America/Chicago',
                                        weekday: 'short',
                                        month: 'short',
                                        day: 'numeric',
                                        hour: 'numeric',
                                        minute: '2-digit',
                                    }).format(new Date(appointment.slot_start))}
                                </td>
                                <td className="px-4 py-3 text-zinc-900">
                                    {appointment.patient_name}
                                    <span className="block text-xs text-zinc-400">{appointment.patient_phone}</span>
                                </td>
                                <td className="px-4 py-3 text-zinc-700">{appointment.service_name ?? '—'}</td>
                                <td className="px-4 py-3 capitalize text-zinc-600">{appointment.patient_type.replace('_', ' ')}</td>
                                <td className="px-4 py-3">
                                    <span className={`rounded-full px-2 py-1 text-xs font-semibold capitalize ${STATUS_STYLES[appointment.status] ?? 'bg-zinc-100 text-zinc-700'}`}>
                                        {appointment.status.replace('_', ' ')}
                                    </span>
                                </td>
                            </tr>
                        ))}
                        {recent.length === 0 && (
                            <tr>
                                <td colSpan={5} className="px-4 py-8 text-center text-zinc-400">
                                    No appointments yet.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </AdminChrome>
    );
}
