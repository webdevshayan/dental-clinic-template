import Link from 'next/link';
import type { Metadata } from 'next';

import { Breadcrumbs, CtaBlock, JsonLd, SectionHeading } from '@/components/storefront';
import { activeServices } from '@/lib/db';
import { CATEGORIES, CATEGORY_LABELS } from '@/lib/facts';
import { breadcrumbSchema } from '@/lib/seo';

export const metadata: Metadata = {
    title: 'Dental Services & Prices',
    description:
        'Every treatment and its real price: exams and cleanings from $99, emergency toothache exams $89, fillings $185, root canals $850. Transparent pricing, no surprise fees.',
    alternates: { canonical: '/services' },
};

export const dynamic = 'force-dynamic';

export default async function ServicesIndex({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
    const { q } = await searchParams;
    const services = await activeServices();
    const needle = (q ?? '').trim().toLowerCase();
    const filtered = needle ? services.filter((service) => `${service.name} ${service.description}`.toLowerCase().includes(needle)) : services;

    return (
        <div className="mx-auto max-w-6xl px-4 py-8">
            <JsonLd schema={breadcrumbSchema([{ label: 'Home', href: '/' }, { label: 'Services', href: '/services' }])} />
            <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Services' }]} />

            <h1 className="text-3xl font-bold text-zinc-900">Services & prices</h1>
            <p className="mt-2 max-w-2xl text-zinc-600">
                The listed price is the full self-pay price. With insurance, your plan typically covers preventive visits 100% — we verify your
                benefits before any treatment.
            </p>

            <form action="/services" className="mt-6 flex max-w-md gap-2" role="search">
                <input
                    type="search"
                    name="q"
                    defaultValue={q}
                    placeholder="Search services…"
                    aria-label="Search services"
                    className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                />
                <button type="submit" className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white">
                    Search
                </button>
            </form>

            {CATEGORIES.map((category) => {
                const inCategory = filtered.filter((service) => service.category === category);

                if (inCategory.length === 0) {
                    return null;
                }

                return (
                    <section key={category} className="mt-10">
                        <SectionHeading title={CATEGORY_LABELS[category] ?? category} />
                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            {inCategory.map((service) => (
                                <Link
                                    key={service.id}
                                    href={`/services/${service.slug}`}
                                    className="rounded-2xl border border-zinc-200 bg-white p-5 transition hover:border-teal-300 hover:shadow-sm"
                                >
                                    <p className="font-semibold text-zinc-900">{service.name}</p>
                                    <p className="mt-2 line-clamp-2 text-sm text-zinc-600">{service.answer_summary}</p>
                                    <p className="mt-3 text-sm font-bold text-teal-800">
                                        ${(service.price_cents / 100).toFixed(2)} · {service.duration_minutes} min
                                        {service.new_patient_only && <span className="ml-2 text-xs font-normal text-zinc-500">new patients</span>}
                                    </p>
                                </Link>
                            ))}
                        </div>
                    </section>
                );
            })}

            <section className="mt-12">
                <CtaBlock />
            </section>
        </div>
    );
}
