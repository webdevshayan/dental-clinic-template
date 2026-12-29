import Link from 'next/link';
import type { Metadata } from 'next';

import { Breadcrumbs, CtaBlock, FaqList, JsonLd, SectionHeading, TrustSignals } from '@/components/storefront';
import { activeDentists, activeServices, approvedReviews, hours } from '@/lib/db';
import { CLINIC, FAQS, INSURANCE_BADGES } from '@/lib/facts';
import { breadcrumbSchema, faqSchema } from '@/lib/seo';

export const metadata: Metadata = {
    title: `Family Dentist in ${CLINIC.city}, ${CLINIC.state} — Book Online in a Minute`,
    description: `${CLINIC.name} offers transparent prices, same-day emergency slots, and gentle care for every age. See prices, meet the dentists, and book your visit online in about a minute.`,
    alternates: { canonical: '/' },
};

export const dynamic = 'force-dynamic';

export default async function Home() {
    const [services, dentists, hoursRows, reviews] = await Promise.all([activeServices(), activeDentists(), hours(), approvedReviews(3)]);

    return (
        <div className="mx-auto max-w-6xl px-4 py-8">
            <JsonLd schema={breadcrumbSchema([{ label: 'Home', href: '/' }])} />
            <JsonLd schema={faqSchema()} />
            <Breadcrumbs items={[{ label: 'Home' }]} />

            {/* Hero — poster-scale two-tone headline, mono micro-label, floating callouts, stat block. */}
            <section className="grain relative grid items-start gap-8 py-6 lg:grid-cols-[1.3fr_1fr]">
                <div>
                    <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-teal-700">
                        Family dentistry · {CLINIC.city} {CLINIC.state} · Mon–Sat
                    </p>
                    <h1 className="mt-4 text-4xl font-bold tracking-tight text-spruce sm:text-6xl">
                        Every smile covered,
                        <span className="block text-spruce/60">before it ever hurts.</span>
                    </h1>
                    <p className="mt-5 max-w-xl text-lg leading-relaxed text-zinc-600">
                        {CLINIC.name} lists every price openly, holds same-day emergency slots every working day, and treats kids from age one up — all
                        from our office at {CLINIC.street}, {CLINIC.city}, {CLINIC.state} {CLINIC.zip}.
                    </p>
                    <div className="mt-7 flex flex-wrap gap-3">
                        <Link
                            href="/book"
                            className="rounded-full bg-teal-700 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-teal-800"
                        >
                            Book Appointment
                        </Link>
                        <Link
                            href="/book?service=toothache-emergency-exam"
                            className="rounded-full border border-red-200 bg-red-50 px-6 py-3 text-sm font-semibold text-red-800 hover:bg-red-100"
                        >
                            Emergency Dental Visit
                        </Link>
                    </div>

                    {/* Floating annotation callouts (calder-style). */}
                    <div className="relative mt-10 hidden h-24 sm:block" aria-hidden>
                        <div className="absolute left-2 top-0 rounded-full border border-ink/10 bg-white px-4 py-2 text-left shadow-sm">
                            <p className="text-[11px] font-bold uppercase tracking-wide text-spruce">SAME-DAY SLOTS</p>
                            <p className="text-xs text-zinc-500">held every working day</p>
                        </div>
                        <div className="callout-line left-[7rem] top-12 h-10" />
                        <div className="absolute left-56 top-14 rounded-full border border-ink/10 bg-white px-4 py-2 text-left shadow-sm">
                            <p className="text-[11px] font-bold uppercase tracking-wide text-spruce">PRICES ONLINE</p>
                            <p className="text-xs text-zinc-500">no surprise fees, ever</p>
                        </div>
                        <div className="callout-line left-[24rem] top-0 h-12" />
                        <div className="absolute left-[26rem] top-12 rounded-full border border-ink/10 bg-white px-4 py-2 text-left shadow-sm">
                            <p className="text-[11px] font-bold uppercase tracking-wide text-spruce">KIDS AGE 1+</p>
                            <p className="text-xs text-zinc-500">gentle first visits</p>
                        </div>
                    </div>
                </div>

                <div className="space-y-4">
                    {/* Stat block (calder corner-stack). */}
                    <div className="grid grid-cols-3 gap-3">
                        {[
                            { label: 'Smiles served', value: '12K+' },
                            { label: 'Patient rating', value: '4.9★' },
                            { label: 'Providers', value: String(dentists.length) },
                        ].map((stat) => (
                            <div key={stat.label} className="rounded-2xl border border-ink/10 bg-white p-4 text-center shadow-sm">
                                <p className="text-2xl font-bold text-spruce">{stat.value}</p>
                                <p className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-zinc-400">{stat.label}</p>
                            </div>
                        ))}
                    </div>
                    <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
                        <h2 className="font-mono text-[11px] font-bold uppercase tracking-widest text-zinc-500">Office hours</h2>
                        <table className="mt-3 min-w-full text-sm">
                            <tbody>
                                {hoursRows.map((row) => (
                                    <tr key={row.weekday}>
                                        <td className="py-1.5 pr-4 font-medium text-zinc-800">
                                            {['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][row.weekday]}
                                        </td>
                                        <td className="py-1.5 text-zinc-600">
                                            {row.closed
                                                ? 'Closed'
                                                : `${String(Math.floor(row.opens_at_minutes / 60)).padStart(2, '0')}:${String(row.opens_at_minutes % 60).padStart(2, '0')} – ${String(Math.floor(row.closes_at_minutes / 60)).padStart(2, '0')}:${String(row.closes_at_minutes % 60).padStart(2, '0')}`}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        <p className="mt-3 text-xs text-zinc-500">
                            {CLINIC.street}, {CLINIC.city}, {CLINIC.state} {CLINIC.zip} · {CLINIC.phone}
                        </p>
                    </div>
                </div>
            </section>

            <section className="mt-8">
                <SectionHeading title="Popular services & real prices" lead="The price you see is the price you pay — no surprise fees." />
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {services.slice(0, 6).map((service) => (
                        <Link
                            key={service.id}
                            href={`/services/${service.slug}`}
                            className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md"
                        >
                            <p className="text-sm font-semibold text-spruce">{service.name}</p>
                            <p className="mt-2 line-clamp-2 text-sm text-zinc-600">{service.answer_summary}</p>
                            <p className="mt-3 text-sm font-bold text-teal-800">
                                ${(service.price_cents / 100).toFixed(0)} · {service.duration_minutes} min
                            </p>
                        </Link>
                    ))}
                </div>
                <p className="mt-4 text-sm">
                    <Link href="/services" className="font-semibold text-teal-800 hover:underline">
                        See all services and prices →
                    </Link>
                </p>
            </section>

            {reviews.length > 0 && (
                <section className="mt-12">
                    <SectionHeading title="What patients say" lead="Every review is written by a real patient after a completed visit." />
                    <div className="grid gap-4 sm:grid-cols-3">
                        {reviews.map((review) => (
                            <div key={review.id} className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
                                <p className="text-amber-500" aria-label={`${review.rating} out of 5 stars`}>
                                    {'★'.repeat(review.rating)}
                                </p>
                                <p className="mt-2 text-sm text-zinc-700">“{review.comment}”</p>
                                <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-zinc-400">— {review.patient_name}</p>
                            </div>
                        ))}
                    </div>
                </section>
            )}

            <section className="mt-12">
                <SectionHeading title="Meet the dentists" />
                <div className="grid gap-4 sm:grid-cols-3">
                    {dentists.map((dentist) => (
                        <div key={dentist.id} className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
                            <p className="font-semibold text-spruce">{dentist.name}</p>
                            <p className="text-xs text-zinc-400">{dentist.credentials}</p>
                            <p className="mt-2 line-clamp-4 text-sm text-zinc-600">{dentist.bio}</p>
                        </div>
                    ))}
                </div>
            </section>

            <section className="mt-12">
                <SectionHeading title="We work with your plan" />
                <ul className="flex flex-wrap gap-2">
                    {INSURANCE_BADGES.map((badge) => (
                        <li key={badge} className="rounded-full border border-zinc-200 bg-white px-4 py-1.5 text-xs font-medium text-zinc-700 shadow-sm">
                            {badge}
                        </li>
                    ))}
                </ul>
            </section>

            <section className="mt-12">
                <SectionHeading title="Why patients choose us" />
                <TrustSignals />
            </section>

            <section className="mt-12">
                <SectionHeading title="Straight answers to common questions" />
                <FaqList faqs={FAQS} />
            </section>

            <section className="mt-12">
                <CtaBlock />
            </section>
        </div>
    );
}
