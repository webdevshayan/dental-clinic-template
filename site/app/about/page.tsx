import type { Metadata } from 'next';

import { Breadcrumbs, CtaBlock, JsonLd, SectionHeading, TrustSignals } from '@/components/storefront';
import { activeDentists } from '@/lib/db';
import { CLINIC } from '@/lib/facts';
import { breadcrumbSchema } from '@/lib/seo';

export const metadata: Metadata = {
    title: 'About Our Practice',
    description:
        'Who we are, the providers you will meet, and the standards we hold ourselves to: transparent pricing, gentle care, and honest treatment plans.',
    alternates: { canonical: '/about' },
};

export const dynamic = 'force-dynamic';

export default async function About() {
    const dentists = await activeDentists();

    return (
        <div className="mx-auto max-w-3xl px-4 py-8">
            <JsonLd schema={breadcrumbSchema([{ label: 'Home', href: '/' }, { label: 'About', href: '/about' }])} />
            <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'About' }]} />

            <h1 className="text-3xl font-bold text-zinc-900">About our practice</h1>
            <p className="mt-4 leading-relaxed text-zinc-700">
                {CLINIC.name} has cared for families around {CLINIC.city} from our office at {CLINIC.street}. We built the practice around three
                promises: tell you the price before we start, explain everything in plain English, and never pressure you into treatment you don&apos;t
                need. The result is a dental home patients actually keep coming back to.
            </p>
            <p className="mt-3 leading-relaxed text-zinc-700">
                Our team covers the full range of family dentistry — preventive cleanings, tooth-colored fillings, root canals, pediatric visits, and
                same-day emergency care. If something needs a specialist, we say so and help you get there.
            </p>

            <section className="mt-10">
                <SectionHeading title="The providers you'll meet" />
                <div className="space-y-4">
                    {dentists.map((dentist) => (
                        <article key={dentist.id} className="rounded-2xl border border-zinc-200 bg-white p-5">
                            <h2 className="font-semibold text-zinc-900">
                                {dentist.name} <span className="text-xs font-normal text-zinc-400">{dentist.credentials}</span>
                            </h2>
                            <p className="mt-2 text-sm leading-relaxed text-zinc-600">{dentist.bio}</p>
                            <p className="mt-3 flex flex-wrap gap-1">
                                {dentist.specialties.map((specialty) => (
                                    <span key={specialty} className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs text-zinc-600">
                                        {specialty}
                                    </span>
                                ))}
                            </p>
                        </article>
                    ))}
                </div>
            </section>

            <section className="mt-10">
                <SectionHeading title="Our standards" />
                <TrustSignals />
            </section>

            <section className="mt-10">
                <CtaBlock />
            </section>
        </div>
    );
}
