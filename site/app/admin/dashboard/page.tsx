import type { Metadata } from 'next';
import Link from 'next/link';

import { StatusButtons } from '@/components/admin-widgets';
import { AdminChrome } from '@/components/admin';
import { requireAdmin } from '@/lib/auth';
import { clinicDayBoundaries } from '@/lib/booking';
import { ensureReady, query } from '@/lib/db';
import { priceLabel } from '@/lib/facts';

export const metadata: Metadata = {
    title: 'Admin · Today',
    robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

interface Row {
    id: number;
    patient_name: string;
    patient_phone: string;
    patient_type: string;
    status: string;
    slot_start: string;
    service_name: string | null;
    dentist_name: string | null;
}

export default async function AdminDashboard() {
    const admin = await requireAdmin();
    await ensureReady();

    // Clinic-local "today" expressed as UTC instants; the day filter runs in
    // the browser-free server using the same tz math the booking engine uses.
    const now = new Date();
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
    const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
    const today = `${get('year')}-${get('month')}-${get('day')}`;
    const { start, end } = clinicDayBoundaries(today);

    const [appointments, inquiriesNew, inquiryTotal, upcomingCount, weekRevenue, noShows, pendingReviews] = await Promise.all([
        query<Row>(
            `SELECT a.id, a.patient_name, a.patient_phone, a.patient_type, a.status, a.slot_start,
                    s.name AS service_name, d.name AS dentist_name
             FROM appointments a
             LEFT JOIN services s ON s.id = a.service_id
             LEFT JOIN dentists d ON d.id = a.dentist_id
             WHERE a.slot_start >= ? AND a.slot_start < ? AND a.status IN ('confirmed', 'completed', 'no_show')
             ORDER BY a.slot_start ASC`,
            [start.toISOString(), end.toISOString()],
        ),
        query<{ count: number }>("SELECT COUNT(*) AS count FROM inquiries WHERE status = 'new'"),
        query<{ count: number }>('SELECT COUNT(*) AS count FROM inquiries'),
        query<{ count: number }>("SELECT COUNT(*) AS count FROM appointments WHERE slot_start > ? AND status = 'confirmed'", [now.toISOString()]),
        query<{ total: number | null }>(
            `SELECT COALESCE(SUM(s.price_cents), 0) AS total
             FROM appointments a JOIN services s ON s.id = a.service_id
             WHERE a.status = 'confirmed' AND a.slot_start >= ?`,
            [now.toISOString()],
        ),
        query<{ count: number }>("SELECT COUNT(*) AS count FROM appointments WHERE status = 'no_show'"),
        query<{ count: number }>("SELECT COUNT(*) AS count FROM reviews WHERE status = 'pending'"),
    ]);

    const cards = [
        { label: 'Today', value: String(appointments.length) },
        { label: 'Upcoming confirmed', value: String(Number(upcomingCount[0]?.count ?? 0)) },
        { label: 'New inquiries', value: String(Number(inquiriesNew[0]?.count ?? 0)) },
        { label: 'Scheduled revenue', value: priceLabel(Number(weekRevenue[0]?.total ?? 0)) },
        { label: 'No-shows (all time)', value: String(Number(noShows[0]?.count ?? 0)) },
    ];

    return (
        <AdminChrome email={admin.email} title="Today">
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
                {cards.map((card) => (
                    <div key={card.label} className="rounded-2xl border border-zinc-200 bg-white p-4">
                        <p className="text-xs font-medium text-zinc-500">{card.label}</p>
                        <p className="mt-2 text-2xl font-bold text-zinc-900">{card.value}</p>
                    </div>
                ))}
            </div>

            <div className="mt-6 flex flex-wrap gap-3 text-sm">
                <Link href="/admin/inquiries" className="rounded-full border border-teal-600 px-4 py-2 font-semibold text-teal-800 hover:bg-teal-50">
                    {Number(inquiriesNew[0]?.count ?? 0)} new inquiry{Number(inquiriesNew[0]?.count ?? 0) === 1 ? '' : 's'} to triage
                </Link>
                <Link href="/admin/practice" className="rounded-full border border-zinc-300 px-4 py-2 font-semibold text-zinc-700 hover:bg-zinc-50">
                    {Number(pendingReviews[0]?.count ?? 0)} review{Number(pendingReviews[0]?.count ?? 0) === 1 ? '' : 's'} to moderate
                </Link>
            </div>

            <h2 className="mt-8 text-sm font-semibold text-zinc-700">Today&apos;s schedule ({appointments.length})</h2>
            <div className="mt-3 space-y-3">
                {appointments.map((appointment) => (
                    <div key={appointment.id} className="rounded-2xl border border-zinc-200 bg-white p-4">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <div>
                                <p className="font-semibold text-zinc-900">
                                    {new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', hour: 'numeric', minute: '2-digit' }).format(new Date(appointment.slot_start))}
                                    {' · '}
                                    {appointment.patient_name}
                                    <span className="ml-2 text-xs font-normal capitalize text-zinc-400">({appointment.patient_type.replace('_', ' ')})</span>
                                </p>
                                <p className="text-xs text-zinc-500">
                                    {appointment.service_name ?? '—'}
                                    {appointment.dentist_name ? ` · ${appointment.dentist_name}` : ''}
                                    {' · '}
                                    {appointment.patient_phone}
                                </p>
                            </div>
                        </div>
                        <div className="mt-3">
                            <StatusButtons appointmentId={appointment.id} status={appointment.status} />
                        </div>
                    </div>
                ))}
                {appointments.length === 0 && (
                    <p className="rounded-2xl border border-dashed border-zinc-300 bg-white p-8 text-center text-sm text-zinc-400">
                        No appointments today — enjoy the quiet chair.
                    </p>
                )}
            </div>
        </AdminChrome>
    );
}
