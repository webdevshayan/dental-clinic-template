import Link from 'next/link';
import type { Metadata } from 'next';

import { Breadcrumbs, CtaBlock, FaqList, JsonLd, SectionHeading, TrustSignals } from '@/components/storefront';
import { activeDentists, activeServices, hours } from '@/lib/db';
import { CLINIC, FAQS, INSURANCE_BADGES } from '@/lib/facts';
import { breadcrumbSchema, faqSchema } from '@/lib/seo';

export const metadata: Metadata = {
    title: `Family Dentist in ${CLINIC.city}, ${CLINIC.state} — Book Online in a Minute`,
    description: `${CLINIC.name} offers transparent prices, same-day emergency slots, and gentle care for every age. See prices, meet the dentists, and book your visit online in about a minute.`,
    alternates: { canonical: '/' },
};

export const dynamic = 'force-dynamic';

export default async function Home() {
    const [services, dentists, hoursRows] = await Promise.all([activeServices(), activeDentists(), hours()]);

    return (
        <div className="mx-auto max-w-6xl px-4 py-8">
            <JsonLd schema={breadcrumbSchema([{ label: 'Home', href: '/' }])} />
            <JsonLd schema={faqSchema()} />
            <Breadcrumbs items={[{ label: 'Home' }]} />

            <section className="grid items-start gap-8 py-4 lg:grid-cols-[1.2fr_1fr]">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-zinc-900 sm:text-4xl">
                        Gentle, modern dental care for every smile in {CLINIC.city}
                    </h1>
                    <p className="mt-4 text-lg leading-relaxed text-zinc-600">
                        {CLINIC.name} lists every price openly, holds same-day emergency slots every working day, and treats kids from age one up — all
                        from our office at {CLINIC.street}, {CLINIC.city}, {CLINIC.state} {CLINIC.zip}.
                    </p>
                    <div className="mt-6 flex flex-wrap gap-3">
                        <Link
                            href="/book"
                            className="rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-teal-800"
                        >
                            Book Appointment
                        </Link>
                        <Link
                            href="/book?service=toothache-emergency-exam"
                            className="rounded-xl border border-red-200 bg-red-50 px-5 py-3 text-sm font-semibold text-red-800 hover:bg-red-100"
                        >
                            Emergency Dental Visit
                        </Link>
                    </div>
                    <div className="mt-8">
                        <p className="text-xs font-semibold uppercase tracking-wide text-zinc-400">We work with your plan</p>
                        <ul className="mt-2 flex flex-wrap gap-2">
                            {INSURANCE_BADGES.map((badge) => (
                                <li key={badge} className="rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-700">
                                    {badge}
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>

                <div className="rounded-2xl border border-zinc-200 bg-white p-5">
                    <h2 className="text-sm font-bold uppercase tracking-wide text-zinc-500">Office hours</h2>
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
            </section>

            <section className="mt-12">
                <SectionHeading title="Popular services & real prices" lead="The price you see is the price you pay — no surprise fees." />
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {services.slice(0, 6).map((service) => (
                        <Link
                            key={service.id}
                            href={`/services/${service.slug}`}
                            className="rounded-2xl border border-zinc-200 bg-white p-5 transition hover:border-teal-300 hover:shadow-sm"
                        >
                            <p className="text-sm font-semibold text-zinc-900">{service.name}</p>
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

            <section className="mt-12">
                <SectionHeading title="Meet the dentists" />
                <div className="grid gap-4 sm:grid-cols-3">
                    {dentists.map((dentist) => (
                        <div key={dentist.id} className="rounded-2xl border border-zinc-200 bg-white p-5">
                            <p className="font-semibold text-zinc-900">{dentist.name}</p>
                            <p className="text-xs text-zinc-400">{dentist.credentials}</p>
                            <p className="mt-2 line-clamp-4 text-sm text-zinc-600">{dentist.bio}</p>
                        </div>
                    ))}
                </div>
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
