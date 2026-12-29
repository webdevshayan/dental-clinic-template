import type { Metadata } from 'next';

import InquiryForm from '@/components/inquiry-form';
import { Breadcrumbs, CtaBlock, HoursTable, JsonLd, SectionHeading } from '@/components/storefront';
import { hours } from '@/lib/db';
import { CLINIC } from '@/lib/facts';
import { breadcrumbSchema } from '@/lib/seo';

export const metadata: Metadata = {
    title: 'Contact & Location',
    description:
        'Call, email, or drop in. We hold same-day emergency slots every working day for toothaches and broken teeth.',
    alternates: { canonical: '/contact' },
};

export const dynamic = 'force-dynamic';

export default async function Contact() {
    const hoursRows = await hours();

    return (
        <div className="mx-auto max-w-3xl px-4 py-8">
            <JsonLd schema={breadcrumbSchema([{ label: 'Home', href: '/' }, { label: 'Contact', href: '/contact' }])} />
            <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Contact' }]} />

            <h1 className="text-3xl font-bold text-zinc-900">Contact & location</h1>

            <div className="mt-6 grid gap-6 sm:grid-cols-2">
                <div className="rounded-2xl border border-zinc-200 bg-white p-5">
                    <h2 className="text-sm font-bold text-zinc-900">Visit</h2>
                    <p className="mt-2 text-sm text-zinc-600">
                        {CLINIC.street}
                        <br />
                        {CLINIC.city}, {CLINIC.state} {CLINIC.zip}
                    </p>
                    <p className="mt-3 text-sm text-zinc-600">
                        <a href={`tel:${CLINIC.phone}`} className="font-semibold text-teal-800 hover:underline">
                            {CLINIC.phone}
                        </a>
                        <br />
                        <a href={`mailto:${CLINIC.email}`} className="hover:underline">
                            {CLINIC.email}
                        </a>
                    </p>
                </div>

                <div className="rounded-2xl border border-zinc-200 bg-white p-5">
                    <h2 className="text-sm font-bold text-zinc-900">Hours</h2>
                    <div className="mt-2">
                        <HoursTable hours={hoursRows} />
                    </div>
                </div>
            </div>

            <section className="mt-10">
                <SectionHeading title="Dental emergency?" lead="Call first if you can — we hold same-day slots every working day. Booking online for the toothache exam is the fastest self-serve path." />
                <CtaBlock />
            </section>

            <section className="mt-10 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6">
                <SectionHeading title="Ask us anything" lead="Insurance, pricing, scheduling — the front desk answers within one business day. No phone tag." />
                <div className="mt-4">
                    <InquiryForm />
                </div>
            </section>
        </div>
    );
}
