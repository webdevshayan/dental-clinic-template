import Link from 'next/link';

import { CancelButton } from '@/components/portal-widgets';
import { requirePatient } from '@/lib/auth';
import { ensureReady, query } from '@/lib/db';
import { CLINIC, priceLabel } from '@/lib/facts';

export const dynamic = 'force-dynamic';

interface UpcomingAppointment {
    id: number;
    slot_start: string;
    status: string;
    payment_option: string;
    price_cents: number;
    service_name: string;
    duration_minutes: number;
    dentist_name: string | null;
}

export default async function PortalHome() {
    const patient = await requirePatient();
    await ensureReady();

    const now = new Date().toISOString();
    const upcoming = await query<UpcomingAppointment>(
        `SELECT a.id, a.slot_start, a.status, a.payment_option, s.price_cents, s.name AS service_name, s.duration_minutes, d.name AS dentist_name
         FROM appointments a
         JOIN services s ON s.id = a.service_id
         LEFT JOIN dentists d ON d.id = a.dentist_id
         WHERE a.patient_id = ? AND a.status = 'confirmed' AND a.slot_start > ?
         ORDER BY a.slot_start ASC LIMIT 20`,
        [patient.id, now],
    );

    return (
        <div className="space-y-4">
            {upcoming.map((appointment) => (
                <div key={appointment.id} className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className="font-semibold text-spruce">
                            {new Intl.DateTimeFormat('en-US', {
                                timeZone: CLINIC.timezone,
                                weekday: 'long',
                                month: 'long',
                                day: 'numeric',
                                hour: 'numeric',
                                minute: '2-digit',
                            }).format(new Date(appointment.slot_start))}
                        </p>
                        <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold capitalize text-teal-800">{appointment.status}</span>
                    </div>
                    <p className="mt-2 text-sm text-zinc-700">
                        {appointment.service_name} · {appointment.duration_minutes} min · with{' '}
                        {appointment.dentist_name ?? 'first available provider'}
                    </p>
                    <p className="text-sm text-zinc-500">
                        {appointment.payment_option === 'insurance'
                            ? 'Insurance on file — we verify benefits before treatment'
                            : `Self-pay ${priceLabel(appointment.price_cents)} due at the visit`}
                    </p>
                    <div className="mt-4">
                        <CancelButton appointmentId={appointment.id} />
                    </div>
                </div>
            ))}

            {upcoming.length === 0 && (
                <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-8 text-center">
                    <p className="text-sm text-zinc-500">No upcoming visits.</p>
                    <Link href="/book" className="mt-3 inline-block rounded-full bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800">
                        Book an appointment
                    </Link>
                </div>
            )}
        </div>
    );
}
