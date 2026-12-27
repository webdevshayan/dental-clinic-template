import { Head, usePage } from '@inertiajs/react';

import AdminLayout from '../../layouts/AdminLayout';
import { priceLabel } from '../../components/storefront';

interface Kpis {
    today_count: number;
    upcoming_count: number;
    pending_new_patients: number;
    estimated_week_revenue_cents: number;
    no_show_count: number;
}

interface AppointmentRow {
    id: number;
    patient_name: string;
    patient_type: string;
    patient_phone: string;
    status: string;
    slot_start: string;
    service?: { name: string; price_cents: number } | null;
}

interface Props {
    kpis: Kpis;
    appointments: AppointmentRow[];
}

function local(iso: string, clinicTimezone: string): string {
    const parsed = new Date(iso.replace(/\[.*$/, ''));

    return Number.isNaN(parsed.getTime())
        ? iso
        : parsed.toLocaleString('en-US', {
              timeZone: clinicTimezone,
              weekday: 'short',
              month: 'short',
              day: 'numeric',
              hour: 'numeric',
              minute: '2-digit',
          });
}

const STATUS_STYLES: Record<string, string> = {
    confirmed: 'bg-teal-50 text-teal-800',
    completed: 'bg-zinc-100 text-zinc-700',
    no_show: 'bg-red-50 text-red-700',
    cancelled: 'bg-amber-50 text-amber-800',
};

export default function Dashboard({ kpis, appointments }: Props) {
    const { clinic } = usePage().props as unknown as { clinic: { name: string; timezone: string } };

    const cards = [
        { label: 'Today', value: String(kpis.today_count) },
        { label: 'Next 7 days', value: String(kpis.upcoming_count) },
        { label: 'New patients to confirm', value: String(kpis.pending_new_patients) },
        { label: 'Est. week revenue', value: priceLabel(kpis.estimated_week_revenue_cents) },
        { label: 'No-shows (all time)', value: String(kpis.no_show_count) },
    ];

    return (
        <AdminLayout title="Clinic dashboard">
            <Head title={`Admin · Dashboard · ${clinic.name}`} />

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
                        {appointments.map((appointment) => (
                            <tr key={appointment.id}>
                                <td className="whitespace-nowrap px-4 py-3 text-zinc-700">
                                    {local(appointment.slot_start, clinic.timezone)}
                                </td>
                                <td className="px-4 py-3 text-zinc-900">
                                    {appointment.patient_name}
                                    <span className="block text-xs text-zinc-400">{appointment.patient_phone}</span>
                                </td>
                                <td className="px-4 py-3 text-zinc-700">{appointment.service?.name ?? '—'}</td>
                                <td className="px-4 py-3 capitalize text-zinc-600">
                                    {appointment.patient_type.replace('_', ' ')}
                                </td>
                                <td className="px-4 py-3">
                                    <span
                                        className={`rounded-full px-2 py-1 text-xs font-semibold capitalize ${
                                            STATUS_STYLES[appointment.status] ?? 'bg-zinc-100 text-zinc-700'
                                        }`}
                                    >
                                        {appointment.status.replace('_', ' ')}
                                    </span>
                                </td>
                            </tr>
                        ))}
                        {appointments.length === 0 && (
                            <tr>
                                <td colSpan={5} className="px-4 py-8 text-center text-zinc-400">
                                    No appointments yet.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </AdminLayout>
    );
}
