import type { Metadata } from 'next';

import { RescheduleForm, StatusButtons } from '@/components/admin-widgets';
import { AdminChrome } from '@/components/admin';
import { requireAdmin } from '@/lib/auth';
import { ensureReady, query } from '@/lib/db';

export const metadata: Metadata = {
    title: 'Admin · Appointments',
    robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

export default async function AdminAppointments() {
    const email = await requireAdmin();
    await ensureReady();

    const appointments = await query<{
        id: number;
        service_id: number;
        patient_name: string;
        patient_phone: string;
        patient_email: string;
        patient_type: string;
        payment_option: string;
        insurance_carrier: string | null;
        insurance_member_id: string | null;
        notes: string | null;
        status: string;
        slot_start: Date;
        service_name: string;
        duration_minutes: number;
    }>(
        `SELECT a.id, a.service_id, a.patient_name, a.patient_phone, a.patient_email, a.patient_type, a.payment_option,
                a.insurance_carrier, a.insurance_member_id, a.notes, a.status, a.slot_start,
                s.name AS service_name, s.duration_minutes
         FROM appointments a JOIN services s ON s.id = a.service_id
         ORDER BY a.slot_start DESC LIMIT 200`,
    );

    return (
        <AdminChrome email={email} title="Appointments">
            <div className="space-y-4">
                {appointments.map((appointment) => (
                    <div key={appointment.id} className="rounded-2xl border border-zinc-200 bg-white p-4">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <div>
                                <p className="font-semibold text-zinc-900">
                                    {appointment.patient_name}
                                    <span className="ml-2 text-xs font-normal capitalize text-zinc-400">({appointment.patient_type.replace('_', ' ')})</span>
                                </p>
                                <p className="text-xs text-zinc-500">
                                    {appointment.patient_phone} · {appointment.patient_email}
                                </p>
                            </div>
                            <p className="text-sm text-zinc-700">
                                {new Intl.DateTimeFormat('en-US', {
                                    timeZone: 'America/Chicago',
                                    weekday: 'short',
                                    month: 'short',
                                    day: 'numeric',
                                    hour: 'numeric',
                                    minute: '2-digit',
                                }).format(new Date(appointment.slot_start))}
                            </p>
                        </div>

                        <p className="mt-2 text-sm text-zinc-700">
                            {appointment.service_name}
                            {appointment.payment_option === 'insurance' && (
                                <span className="text-zinc-400">
                                    {' '}
                                    · insurance: {appointment.insurance_carrier ?? 'carrier to verify'}
                                    {appointment.insurance_member_id ? ` (#${appointment.insurance_member_id})` : ''}
                                </span>
                            )}
                            {appointment.notes && <span className="block text-xs text-zinc-500">{appointment.notes}</span>}
                        </p>

                        <div className="mt-3">
                            <StatusButtons appointmentId={appointment.id} status={appointment.status} />
                        </div>

                        <details className="mt-3">
                            <summary className="cursor-pointer text-xs font-semibold text-teal-700">Reschedule</summary>
                            <RescheduleForm appointmentId={appointment.id} serviceId={appointment.service_id} />
                        </details>
                    </div>
                ))}

                {appointments.length === 0 && (
                    <p className="rounded-2xl border border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-400">No appointments yet.</p>
                )}
            </div>
        </AdminChrome>
    );
}
