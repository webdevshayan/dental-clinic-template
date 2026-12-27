import type { Metadata } from 'next';

import { Breadcrumbs, CtaBlock, FaqList, JsonLd, SectionHeading } from '@/components/storefront';
import { FAQS } from '@/lib/facts';
import { breadcrumbSchema, faqSchema } from '@/lib/seo';

export const metadata: Metadata = {
    title: 'Frequently Asked Questions',
    description:
        'Insurance, prices, first visits, kids, X-ray safety, and cancellations — straight answers to the questions patients ask most before booking.',
    alternates: { canonical: '/faq' },
};

export default function Faq() {
    return (
        <div className="mx-auto max-w-3xl px-4 py-8">
            <JsonLd schema={breadcrumbSchema([{ label: 'Home', href: '/' }, { label: 'FAQ', href: '/faq' }])} />
            <JsonLd schema={faqSchema()} />
            <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'FAQ' }]} />

            <h1 className="text-3xl font-bold text-zinc-900">Frequently asked questions</h1>
            <p className="mt-2 text-zinc-600">
                The short version: yes we take your PPO plan, prices are listed everywhere, and same-day emergency slots are held every working day.
            </p>

            <section className="mt-8">
                <SectionHeading title="Patients ask most" />
                <FaqList faqs={FAQS} />
            </section>

            <section className="mt-12">
                <CtaBlock />
            </section>
        </div>
    );
}
