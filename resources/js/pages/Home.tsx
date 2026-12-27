import { Head } from '@inertiajs/react';
import { useEffect } from 'react';

import ClinicLayout from '../layouts/ClinicLayout';
import {
    CtaBlock,
    FaqList,
    HoursTable,
    ServiceCard,
    SectionHeading,
    TrustSignals,
    type DentistView,
    type FactsView,
    type HourView,
    type ServiceView,
} from '../components/storefront';
import { initAnalytics } from '../lib/analytics';

interface Props {
    services: ServiceView[];
    dentists: DentistView[];
    hours: HourView[];
    faqs: [string, string][];
    insurance: string[];
    facts: FactsView;
}

export default function Home({ services, dentists, hours, faqs, insurance, facts }: Props) {
    useEffect(() => initAnalytics(), []);

    return (
        <ClinicLayout>
            <Head title="Family & Emergency Dentist in Austin, TX" />

            {/* Hero */}
            <section className="bg-gradient-to-b from-teal-50 to-white">
                <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 md:grid-cols-2 md:items-center">
                    <div>
                        <p className="text-sm font-semibold uppercase tracking-wide text-teal-700">
                            Now accepting new patients
                        </p>
                        <h1 className="mt-3 text-3xl font-bold tracking-tight text-zinc-900 sm:text-4xl">
                            Gentle, modern dental care for every smile in your family
                        </h1>
                        <p className="mt-4 max-w-lg text-base leading-relaxed text-zinc-600">
                            Cleanings, same-day emergency relief, fillings, and children&apos;s dentistry in{' '}
                            {facts.city}. Transparent prices on every service, most PPO insurance accepted, and a team
                            that explains everything before doing anything.
                        </p>
                        <div className="mt-6 flex flex-wrap gap-3">
                            <a
                                href="/book"
                                className="rounded-lg bg-teal-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-500 focus:outline-2 focus:outline-offset-2 focus:outline-teal-600"
                            >
                                Book appointment
                            </a>
                            <a
                                href={`tel:${facts.phone}`}
                                className="rounded-lg border border-red-300 bg-red-50 px-5 py-3 text-sm font-semibold text-red-700 transition hover:bg-red-100"
                            >
                                Emergency dental visit
                            </a>
                        </div>
                    </div>
                    <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
                        <h2 className="text-sm font-semibold text-zinc-900">Clinic hours</h2>
                        <div className="mt-3">
                            <HoursTable hours={hours} />
                        </div>
                        <p className="mt-4 text-sm text-zinc-600">
                            {facts.street}, {facts.city}, {facts.state} {facts.zip}
                        </p>
                    </div>
                </div>
            </section>

            {/* Insurance badges */}
            <section aria-label="Accepted insurance" className="border-y border-zinc-100 bg-white">
                <div className="mx-auto max-w-6xl px-4 py-6">
                    <p className="text-center text-xs font-semibold uppercase tracking-wide text-zinc-500">
                        Insurance plans accepted
                    </p>
                    <ul className="mt-3 flex flex-wrap justify-center gap-2">
                        {insurance.map((carrier) => (
                            <li
                                key={carrier}
                                className="rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs font-medium text-zinc-700"
                            >
                                {carrier}
                            </li>
                        ))}
                    </ul>
                </div>
            </section>

            {/* Services */}
            <section className="mx-auto max-w-6xl px-4 py-14">
                <SectionHeading
                    title="Services with honest prices"
                    lead="Every service lists the real self-pay price and how long the visit takes. If you have insurance, your cost is usually lower — we verify benefits before treatment."
                />
                <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {services.map((service) => (
                        <ServiceCard key={service.id} service={service} />
                    ))}
                </div>
            </section>

            {/* Dentists */}
            <section className="border-y border-zinc-100 bg-zinc-50">
                <div className="mx-auto max-w-6xl px-4 py-14">
                    <SectionHeading
                        title="Meet your dentists"
                        lead="Real providers with real credentials. You will always know who is treating you and why."
                    />
                    <div className="mt-8 grid gap-4 md:grid-cols-3">
                        {dentists.map((dentist) => (
                            <article key={dentist.id} className="rounded-2xl border border-zinc-200 bg-white p-5">
                                <div className="flex items-center gap-3">
                                    <span
                                        aria-hidden
                                        className="flex h-11 w-11 items-center justify-center rounded-full bg-teal-100 text-sm font-bold text-teal-800"
                                    >
                                        {dentist.name
                                            .replace('Dr. ', '')
                                            .split(' ')
                                            .map((part) => part[0])
                                            .join('')}
                                    </span>
                                    <div>
                                        <h3 className="font-semibold text-zinc-900">{dentist.name}</h3>
                                        <p className="text-xs font-medium text-zinc-500">{dentist.credentials}</p>
                                    </div>
                                </div>
                                <p className="mt-3 line-clamp-4 text-sm leading-relaxed text-zinc-600">{dentist.bio}</p>
                                <p className="mt-3 text-xs font-medium text-teal-700">
                                    {dentist.specialties.join(' · ')}
                                </p>
                            </article>
                        ))}
                    </div>
                </div>
            </section>

            {/* FAQ */}
            <section className="mx-auto max-w-4xl px-4 py-14">
                <SectionHeading
                    title="Questions patients actually ask"
                    lead="Short, honest answers. If yours is not here, call us — a person answers."
                />
                <div className="mt-8">
                    <FaqList faqs={faqs} />
                </div>
                <p className="mt-4 text-sm text-zinc-600">
                    More answers on the{' '}
                    <a className="underline hover:text-zinc-900" href="/faq">
                        full FAQ page
                    </a>
                    .
                </p>
            </section>

            {/* Trust + CTA */}
            <section className="mx-auto max-w-6xl px-4 pb-16">
                <TrustSignals />
                <div className="mt-8">
                    <CtaBlock facts={facts} />
                </div>
            </section>
        </ClinicLayout>
    );
}
