import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';

import { AnswerBlock, Breadcrumbs, CtaBlock, JsonLd } from '@/components/storefront';
import { activeServices } from '@/lib/db';
import { breadcrumbSchema, serviceSchema } from '@/lib/seo';

export const dynamic = 'force-dynamic';

interface Params {
    params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
    const { slug } = await params;
    const services = await activeServices();
    const service = services.find((candidate) => candidate.slug === slug);

    if (!service) {
        return { title: 'Service not found' };
    }

    return {
        title: `${service.name} — $${(service.price_cents / 100).toFixed(2)}`,
        description: service.answer_summary || service.description,
        alternates: { canonical: `/services/${service.slug}` },
    };
}

export default async function ServiceShow({ params }: Params) {
    const { slug } = await params;
    const services = await activeServices();
    const service = services.find((candidate) => candidate.slug === slug);

    if (!service) {
        notFound();
    }

    const related = services.filter((candidate) => candidate.category === service.category && candidate.id !== service.id).slice(0, 3);

    return (
        <div className="mx-auto max-w-3xl px-4 py-8">
            <JsonLd schema={breadcrumbSchema([{ label: 'Home', href: '/' }, { label: 'Services', href: '/services' }, { label: service.name }])} />
            <JsonLd schema={serviceSchema(service)} />
            <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Services', href: '/services' }, { label: service.name }]} />

            <h1 className="text-3xl font-bold text-zinc-900">{service.name}</h1>
            <p className="mt-2 text-sm font-semibold text-teal-800">
                ${(service.price_cents / 100).toFixed(2)} self-pay · {service.duration_minutes} min visit
                {service.new_patient_only && ' · new patients'}
            </p>

            <div className="mt-4">
                <AnswerBlock answer={service.answer_summary} />
            </div>

            <p className="mt-4 leading-relaxed text-zinc-700">{service.description}</p>

            <div className="mt-6 rounded-2xl border border-zinc-200 bg-white p-5">
                <h2 className="text-sm font-bold text-zinc-900">What to expect</h2>
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-zinc-600">
                    <li>Pick a time that works for you — slots update live, no phone tag.</li>
                    <li>We confirm instantly. Bring your insurance card if you have one.</li>
                    <li>You get a written plan with prices before any treatment starts.</li>
                </ol>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
                <Link
                    href={`/book?service=${service.slug}`}
                    className="rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white hover:bg-teal-800"
                >
                    Book {service.name}
                </Link>
                {related.map((candidate) => (
                    <Link
                        key={candidate.id}
                        href={`/services/${candidate.slug}`}
                        className="rounded-xl border border-zinc-300 px-4 py-3 text-sm text-zinc-700 hover:border-teal-400"
                    >
                        {candidate.name}
                    </Link>
                ))}
            </div>

            <section className="mt-12">
                <CtaBlock />
            </section>
        </div>
    );
}
