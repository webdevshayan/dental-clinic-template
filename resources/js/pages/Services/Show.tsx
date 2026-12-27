import { Head } from '@inertiajs/react';

import ClinicLayout, { useShared } from '../../layouts/ClinicLayout';
import {
    AnswerBlock,
    Breadcrumbs,
    CtaBlock,
    SectionHeading,
    ServiceCard,
    type DentistView,
    type ServiceView,
    priceLabel,
    durationLabel,
} from '../../components/storefront';

interface Props {
    service: ServiceView;
    dentists: DentistView[];
    related: ServiceView[];
}

const STEP_TITLES = [
    'What this visit covers',
    'What it costs and how long it takes',
    'What happens at the appointment',
];

export default function ServiceShow({ service, dentists, related }: Props) {
    const { clinic } = useShared();

    return (
        <ClinicLayout>
            <Head title={`${service.name} — price, duration, what to expect`} />

            <div className="mx-auto max-w-4xl px-4 py-10">
                <Breadcrumbs
                    items={[
                        { label: 'Home', href: '/' },
                        { label: 'Services', href: '/services' },
                        { label: service.name },
                    ]}
                />

                <h1 className="mt-4 text-3xl font-bold tracking-tight text-zinc-900">{service.name}</h1>

                <div className="mt-6">
                    <AnswerBlock answer={service.answer_summary} />
                </div>

                <section className="mt-8 grid gap-4 sm:grid-cols-3">
                    <div className="rounded-2xl border border-zinc-200 p-5 text-center">
                        <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Self-pay price</p>
                        <p className="mt-1 text-2xl font-bold text-zinc-900">{priceLabel(service.price_cents)}</p>
                    </div>
                    <div className="rounded-2xl border border-zinc-200 p-5 text-center">
                        <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Visit length</p>
                        <p className="mt-1 text-2xl font-bold text-zinc-900">
                            {durationLabel(service.duration_minutes)}
                        </p>
                    </div>
                    <div className="rounded-2xl border border-zinc-200 p-5 text-center">
                        <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Category</p>
                        <p className="mt-1 text-2xl font-bold text-zinc-900 capitalize">{service.category}</p>
                    </div>
                </section>

                <ol className="mt-10 space-y-6">
                    <li>
                        <h2 className="text-lg font-semibold text-zinc-900">{STEP_TITLES[0]}</h2>
                        <p className="mt-2 text-sm leading-relaxed text-zinc-600">{service.description}</p>
                    </li>
                    <li>
                        <h2 className="text-lg font-semibold text-zinc-900">{STEP_TITLES[1]}</h2>
                        <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                            You pay {priceLabel(service.price_cents)} self-pay, and the visit takes{' '}
                            {durationLabel(service.duration_minutes)}. If you use insurance, we verify your benefits
                            first and tell you your exact cost before we begin — no surprise line items afterwards.
                        </p>
                    </li>
                    <li>
                        <h2 className="text-lg font-semibold text-zinc-900">{STEP_TITLES[2]}</h2>
                        <ol className="mt-2 list-inside list-decimal space-y-1.5 text-sm leading-relaxed text-zinc-600">
                            <li>Check in with your name — we already have your booking.</li>
                            <li>A team member reviews your history and answers questions before anything starts.</li>
                            <li>The dentist explains findings as they work, in plain English.</li>
                            <li>
                                You leave with a written summary, the price you were quoted, and next steps only if you
                                need them.
                            </li>
                        </ol>
                    </li>
                </ol>

                <div className="mt-10 rounded-2xl border border-teal-200 bg-teal-50/60 p-6">
                    <h2 className="text-lg font-semibold text-zinc-900">Book this visit</h2>
                    <p className="mt-1 text-sm text-zinc-600">
                        Pick a real-time open slot — what you see is what is actually free.
                    </p>
                    <a
                        href={`/book?service=${service.slug}`}
                        className="mt-4 inline-block rounded-lg bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-500"
                    >
                        Book {service.name}
                    </a>
                </div>

                <section className="mt-12">
                    <h2 className="text-lg font-semibold text-zinc-900">Providers for this visit</h2>
                    <ul className="mt-3 space-y-2">
                        {dentists.map((dentist) => (
                            <li key={dentist.id} className="text-sm text-zinc-700">
                                <span className="font-semibold text-zinc-900">{dentist.name}</span>,{' '}
                                {dentist.credentials}
                            </li>
                        ))}
                    </ul>
                </section>

                <div className="mt-12">
                    <CtaBlock facts={clinic} />
                </div>

                {related.length > 0 ? (
                    <section className="mt-12">
                        <SectionHeading title="Related services" />
                        <div className="mt-6 grid gap-4 sm:grid-cols-3">
                            {related.map((item) => (
                                <ServiceCard key={item.id} service={item} />
                            ))}
                        </div>
                    </section>
                ) : null}
            </div>
        </ClinicLayout>
    );
}
