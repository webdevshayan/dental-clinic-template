import { Head } from '@inertiajs/react';

import ClinicLayout from '../layouts/ClinicLayout';
import {
    Breadcrumbs,
    CtaBlock,
    FreshnessBadge,
    SectionHeading,
    TrustSignals,
    type DentistView,
    type FactsView,
} from '../components/storefront';

interface Props {
    dentists: DentistView[];
    facts: FactsView;
}

const updatedAt = '2026-12-28';

export default function About({ dentists, facts }: Props) {
    return (
        <ClinicLayout>
            <Head title="About Our Practice" />

            <div className="mx-auto max-w-4xl px-4 py-10">
                <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'About' }]} />

                <h1 className="mt-4 text-3xl font-bold tracking-tight text-zinc-900">About {facts.name}</h1>

                <div className="mt-6 space-y-4 text-sm leading-relaxed text-zinc-700">
                    <p>
                        {facts.name} is a family and general dental practice in {facts.city}, {facts.state}. We take a
                        simple position: dental work should not be a mystery. You will always know what a visit costs,
                        how long it takes, and what the dentist found before anyone picks up an instrument.
                    </p>
                    <p>
                        The practice covers the whole family — six-month cleanings, fillings, root canals,
                        children&apos;s dentistry, and same-day emergency care. Emergency slots are held open every
                        working day because toothaches do not schedule themselves.
                    </p>
                    <p>
                        This page is part of a demo template for dental clinics. The providers and details below are
                        sample data showing how a real practice would present its team.
                    </p>
                </div>

                <div className="mt-10">
                    <SectionHeading
                        title="Our providers"
                        lead="Credentials first, chair manner second — you get both."
                    />
                    <div className="mt-6 grid gap-4 md:grid-cols-3">
                        {dentists.map((dentist) => (
                            <article key={dentist.id} className="rounded-2xl border border-zinc-200 p-5">
                                <h2 className="font-semibold text-zinc-900">{dentist.name}</h2>
                                <p className="text-xs font-medium text-zinc-500">{dentist.credentials}</p>
                                <p className="mt-3 text-sm leading-relaxed text-zinc-600">{dentist.bio}</p>
                                <p className="mt-3 text-xs font-medium text-teal-700">
                                    {dentist.specialties.join(' · ')}
                                </p>
                            </article>
                        ))}
                    </div>
                </div>

                <div className="mt-10">
                    <TrustSignals />
                </div>

                <div className="mt-8">
                    <FreshnessBadge updatedAt={updatedAt} />
                </div>

                <div className="mt-10">
                    <CtaBlock facts={facts} />
                </div>
            </div>
        </ClinicLayout>
    );
}
