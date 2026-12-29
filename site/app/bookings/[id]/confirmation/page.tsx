import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';

import { Breadcrumbs } from '@/components/storefront';
import { ensureReady, query } from '@/lib/db';
import { CLINIC, priceLabel } from '@/lib/facts';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
    title: 'Appointment Confirmed',
    robots: { index: false, follow: false },
};

/**
 * Confirmation is a capability page: the appointment id alone reveals nothing.
 * The visitor must present the random confirmation code issued at booking time
 * (either in the URL from the funnel or typed into the code box).
 */
export default async function Confirmation({
    params,
    searchParams,
}: {
    params: Promise<{ id: string }>;
    searchParams: Promise<{ code?: string }>;
}) {
    const { id } = await params;
    const { code } = await searchParams;
    const appointmentId = Number(id);

    if (!Number.isInteger(appointmentId)) {
        notFound();
    }

    await ensureReady();

    const rows = await query<{
        id: number;
        patient_name: string;
        patient_type: string;
        payment_option: string;
        insurance_carrier: string | null;
        slot_start: string;
        status: string;
        confirmation_code: string;
        service_name: string;
        price_cents: number;
        duration_minutes: number;
        dentist_name: string | null;
    }>(
        `SELECT a.id, a.patient_name, a.patient_type, a.payment_option, a.insurance_carrier, a.slot_start, a.status,
                a.confirmation_code, s.name AS service_name, s.price_cents, s.duration_minutes, d.name AS dentist_name
         FROM appointments a
         JOIN services s ON s.id = a.service_id
         LEFT JOIN dentists d ON d.id = a.dentist_id
         WHERE a.id = ?`,
        [appointmentId],
    );

    const appointment = rows[0];

    // Wrong or missing code: show a generic confirmation lookup — no PII.
    if (!appointment || !code || appointment.confirmation_code.toUpperCase() !== code.trim().toUpperCase()) {
        return (
            <div className="mx-auto max-w-2xl px-4 py-10">
                <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Appointment confirmed' }]} />
                <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center">
                    <h1 className="text-2xl font-bold text-zinc-900">Appointment not found</h1>
                    <p className="mt-2 text-sm text-zinc-600">
                        This confirmation link needs the reference code from your booking. Check the link, or call us at{' '}
                        <a href={`tel:${CLINIC.phone}`} className="font-semibold text-teal-800 hover:underline">
                            {CLINIC.phone}
                        </a>{' '}
                        and we will find your visit.
                    </p>
                </div>
                <div className="mt-8 flex flex-wrap gap-3">
                    <Link href="/" className="rounded-full border border-zinc-300 px-4 py-2.5 text-sm font-semibold text-zinc-700 hover:border-teal-400">
                        Back to home
                    </Link>
                    <Link href="/book" className="rounded-full bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800">
                        Book another visit
                    </Link>
                </div>
            </div>
        );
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
                    Your reference is{' '}
                    <span className="rounded bg-white px-2 py-0.5 font-mono font-bold text-teal-900">{appointment.confirmation_code}</span> — keep it to
                    manage your visit. Want changes or reminders? Create a patient account and your visits appear automatically.
                </p>
                <Link href="/portal/register" className="mt-4 inline-block rounded-full bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800">
                    Create my patient account
                </Link>
            </div>

            <dl className="mt-8 divide-y divide-zinc-100 rounded-2xl border border-zinc-200">
                {[
                    ['Service', appointment.service_name],
                    ['When', when],
                    ['With', appointment.dentist_name ?? 'First available provider'],
                    ['Patient', `${appointment.patient_name} (${appointment.patient_type.replace('_', ' ')})`],
                    [
                        'Payment',
                        appointment.payment_option === 'insurance'
                            ? `Insurance — ${appointment.insurance_carrier ?? 'carrier to verify'}`
                            : `Self-pay — ${priceLabel(appointment.price_cents)} due at the visit`,
                    ],
                    ['Where', `${CLINIC.street}, ${CLINIC.city}, ${CLINIC.state} ${CLINIC.zip}`],
                    ['Status', appointment.status.replace('_', ' ')],
                ].map(([label, value]) => (
                    <div key={label} className="flex items-start justify-between gap-4 p-4">
                        <dt className="text-sm font-semibold text-zinc-500">{label}</dt>
                        <dd className="text-right text-sm text-zinc-800">{value}</dd>
                    </div>
                ))}
            </dl>

            <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/" className="rounded-full border border-zinc-300 px-4 py-2.5 text-sm font-semibold text-zinc-700 hover:border-teal-400">
                    Back to home
                </Link>
                <Link href="/book" className="rounded-full bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800">
                    Book another visit
                </Link>
            </div>
        </div>
    );
}
