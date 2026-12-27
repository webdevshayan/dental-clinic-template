import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';

import { Breadcrumbs } from '@/components/storefront';
import { ensureReady, query } from '@/lib/db';
import { CLINIC } from '@/lib/facts';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
    title: 'Appointment Confirmed',
    robots: { index: false, follow: false },
};

export default async function Confirmation({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const appointmentId = Number(id);

    if (!Number.isInteger(appointmentId)) {
        notFound();
    }

    await ensureReady();

    const rows = await query<{
        id: number;
        patient_name: string;
        patient_email: string;
        patient_type: string;
        payment_option: string;
        insurance_carrier: string | null;
        slot_start: Date;
        status: string;
        service_name: string;
        price_cents: number;
        duration_minutes: number;
    }>(
        `SELECT a.id, a.patient_name, a.patient_email, a.patient_type, a.payment_option, a.insurance_carrier, a.slot_start, a.status,
                s.name AS service_name, s.price_cents, s.duration_minutes
         FROM appointments a JOIN services s ON s.id = a.service_id WHERE a.id = $1`,
        [appointmentId],
    );

    const appointment = rows[0];

    if (!appointment) {
        notFound();
    }

    const when = new Intl.DateTimeFormat('en-US', {
        timeZone: CLINIC.timezone,
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
    }).format(new Date(appointment.slot_start));

    return (
        <div className="mx-auto max-w-2xl px-4 py-10">
            <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Appointment confirmed' }]} />

            <div className="rounded-2xl border border-teal-200 bg-teal-50/60 p-8 text-center">
                <span aria-hidden className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-teal-600 text-2xl text-white">
                    ✓
                </span>
                <h1 className="mt-4 text-2xl font-bold text-zinc-900">You&apos;re booked</h1>
                <p className="mt-2 text-sm text-teal-900">
                    A confirmation would normally be sent to {appointment.patient_email}. This is a demo, so no email is actually sent.
                </p>
            </div>

            <dl className="mt-8 divide-y divide-zinc-100 rounded-2xl border border-zinc-200">
                {[
                    ['Service', appointment.service_name],
                    ['When', when],
                    ['Patient', `${appointment.patient_name} (${appointment.patient_type})`],
                    [
                        'Payment',
                        appointment.payment_option === 'insurance'
                            ? `Insurance — ${appointment.insurance_carrier ?? 'carrier to verify'}`
                            : `Self-pay — $${Math.round(appointment.price_cents / 100)} due at the visit`,
                    ],
                    ['Where', `${CLINIC.street}, ${CLINIC.city}, ${CLINIC.state} ${CLINIC.zip}`],
                    ['Status', appointment.status],
                ].map(([label, value]) => (
                    <div key={label} className="flex items-start justify-between gap-4 p-4">
                        <dt className="text-sm font-semibold text-zinc-500">{label}</dt>
                        <dd className="text-right text-sm text-zinc-800">{value}</dd>
                    </div>
                ))}
            </dl>

            <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/" className="rounded-xl border border-zinc-300 px-4 py-2.5 text-sm font-semibold text-zinc-700 hover:border-teal-400">
                    Back to home
                </Link>
                <Link href="/book" className="rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800">
                    Book another visit
                </Link>
            </div>
        </div>
    );
}
