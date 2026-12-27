import { Head } from '@inertiajs/react';

import ClinicLayout from '../layouts/ClinicLayout';
import { Breadcrumbs, CtaBlock, HoursTable, type FactsView, type HourView } from '../components/storefront';

interface Props {
    hours: HourView[];
    facts: FactsView;
}

export default function Contact({ hours, facts }: Props) {
    return (
        <ClinicLayout>
            <Head title="Contact & Location" />

            <div className="mx-auto max-w-3xl px-4 py-10">
                <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Contact' }]} />

                <h1 className="mt-4 text-3xl font-bold tracking-tight text-zinc-900">Contact &amp; location</h1>

                <div className="mt-8 grid gap-6 sm:grid-cols-2">
                    <div className="rounded-2xl border border-zinc-200 p-5">
                        <h2 className="font-semibold text-zinc-900">Talk to a person</h2>
                        <p className="mt-2 text-sm text-zinc-600">
                            Phone:{' '}
                            <a className="font-semibold underline hover:text-zinc-900" href={`tel:${facts.phone}`}>
                                {facts.phone}
                            </a>
                        </p>
                        <p className="mt-1 text-sm text-zinc-600">
                            Email:{' '}
                            <a className="underline hover:text-zinc-900" href={`mailto:${facts.email}`}>
                                {facts.email}
                            </a>
                        </p>
                        <p className="mt-3 text-sm text-zinc-600">
                            Toothache, swelling, or a broken tooth? Call — we hold same-day emergency slots every
                            working day.
                        </p>
                    </div>

                    <div className="rounded-2xl border border-zinc-200 p-5">
                        <h2 className="font-semibold text-zinc-900">Visit us</h2>
                        <p className="mt-2 text-sm text-zinc-600">
                            {facts.street}
                            <br />
                            {facts.city}, {facts.state} {facts.zip}
                        </p>
                        <p className="mt-3 text-sm text-zinc-600">
                            Ground-floor entrance, free parking behind the building, wheelchair accessible.
                        </p>
                    </div>
                </div>

                <div className="mt-8 rounded-2xl border border-zinc-200 p-5">
                    <h2 className="font-semibold text-zinc-900">Hours</h2>
                    <div className="mt-3">
                        <HoursTable hours={hours} />
                    </div>
                </div>

                <div className="mt-10">
                    <CtaBlock facts={facts} />
                </div>
            </div>
        </ClinicLayout>
    );
}
