import { Head, Link } from '@inertiajs/react';

import ClinicLayout from '../../layouts/ClinicLayout';

interface ResultView {
    outcome: 'confirmed' | 'cancelled' | 'already_cancelled' | 'already_past';
    service: string;
    patient_name: string;
    slot_label: string;
    slot_time: string;
}

interface Props {
    result: ResultView;
}

const messages: Record<ResultView['outcome'], { title: string; body: string; tone: 'teal' | 'amber' | 'zinc' }> = {
    confirmed: {
        title: 'Visit confirmed',
        body: 'Thanks for letting us know — we have you down and will see you then.',
        tone: 'teal',
    },
    cancelled: {
        title: 'Visit cancelled',
        body: 'Your appointment has been cancelled and the time is open for other patients again. Book again whenever you are ready.',
        tone: 'amber',
    },
    already_cancelled: {
        title: 'Already cancelled',
        body: 'This appointment was already cancelled, so there is nothing to change.',
        tone: 'zinc',
    },
    already_past: {
        title: 'Visit already over',
        body: 'This appointment time has already passed. Call us and we will get you a new time.',
        tone: 'zinc',
    },
};

const tones: Record<ResultView['outcome'], string> = {
    confirmed: 'border-teal-200 bg-teal-50/60 text-teal-900',
    cancelled: 'border-amber-200 bg-amber-50/60 text-amber-900',
    already_cancelled: 'border-zinc-200 bg-zinc-50 text-zinc-700',
    already_past: 'border-zinc-200 bg-zinc-50 text-zinc-700',
};

export default function Result({ result }: Props) {
    const message = messages[result.outcome];

    return (
        <ClinicLayout>
            <Head title={message.title} />

            <div className="mx-auto max-w-2xl px-4 py-12">
                <div className={`rounded-2xl border p-8 text-center ${tones[result.outcome]}`}>
                    <h1 className="text-2xl font-bold text-zinc-900">{message.title}</h1>
                    <p className="mt-2 text-sm">{message.body}</p>
                </div>

                <dl className="mt-8 divide-y divide-zinc-100 rounded-2xl border border-zinc-200">
                    {[
                        ['Service', result.service],
                        ['When', `${result.slot_label} at ${result.slot_time}`],
                        ['Patient', result.patient_name],
                    ].map(([label, value]) => (
                        <div key={label} className="flex items-start justify-between gap-4 p-4">
                            <dt className="text-sm font-medium text-zinc-500">{label}</dt>
                            <dd className="text-right text-sm font-semibold text-zinc-900">{value}</dd>
                        </div>
                    ))}
                </dl>

                <p className="mt-8 text-sm text-zinc-600">
                    Need a different time?{' '}
                    <Link className="underline hover:text-zinc-900" href="/book">
                        Book another visit
                    </Link>{' '}
                    online in under two minutes.
                </p>
            </div>
        </ClinicLayout>
    );
}
