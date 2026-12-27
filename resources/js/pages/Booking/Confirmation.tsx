import { Head } from '@inertiajs/react';

import ClinicLayout, { useShared } from '../../layouts/ClinicLayout';
import { CtaBlock, type FactsView, type ServiceView } from '../../components/storefront';

interface AppointmentView {
    id: number;
    patient_name: string;
    patient_email: string;
    slot_label: string;
    slot_time: string;
    patient_type: string;
    payment_option: string;
    insurance_carrier: string | null;
    status: string;
}

interface Props {
    appointment: AppointmentView;
    service: ServiceView;
    facts: FactsView;
}

export default function Confirmation({ appointment, service, facts }: Props) {
    const { clinic } = useShared();

    return (
        <ClinicLayout>
            <Head title="Appointment Confirmed" />

            <div className="mx-auto max-w-2xl px-4 py-12">
                <div className="rounded-2xl border border-teal-200 bg-teal-50/60 p-8 text-center">
                    <span
                        aria-hidden
                        className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-teal-600 text-2xl text-white"
                    >
                        ✓
                    </span>
                    <h1 className="mt-4 text-2xl font-bold text-zinc-900">You&apos;re booked</h1>
                    <p className="mt-2 text-sm text-teal-900">
                        A confirmation would normally be sent to {appointment.patient_email}. This is a demo, so no
                        email is actually sent.
                    </p>
                </div>

                <dl className="mt-8 divide-y divide-zinc-100 rounded-2xl border border-zinc-200">
                    {[
                        ['Service', service.name],
                        ['When', `${appointment.slot_label} at ${appointment.slot_time}`],
                        ['Patient', appointment.patient_name],
                        [
                            'Payment',
                            appointment.payment_option === 'insurance'
                                ? `Insurance — ${appointment.insurance_carrier ?? 'carrier to verify'}`
                                : `Self-pay — $${Math.round(service.price_cents / 100)} due at the visit`,
                        ],
                        ['Where', `${clinic.street}, ${clinic.city}, ${clinic.state} ${clinic.zip}`],
                        ['Status', appointment.status],
                    ].map(([label, value]) => (
                        <div key={label} className="flex items-start justify-between gap-4 p-4">
                            <dt className="text-sm font-medium text-zinc-500">{label}</dt>
                            <dd className="text-right text-sm font-semibold text-zinc-900">{value}</dd>
                        </div>
                    ))}
                </dl>

                <div className="mt-8 text-sm text-zinc-600">
                    <h2 className="font-semibold text-zinc-900">Need to change it?</h2>
                    <p className="mt-1">
                        Call {facts.phone} or email {facts.email} at least 24 hours ahead and we will move your
                        appointment with no fee.
                    </p>
                </div>

                <div className="mt-10">
                    <CtaBlock facts={facts} />
                </div>
            </div>
        </ClinicLayout>
    );
}
