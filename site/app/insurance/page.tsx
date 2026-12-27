import type { Metadata } from 'next';

import { Breadcrumbs, CtaBlock, JsonLd, SectionHeading, TrustSignals } from '@/components/storefront';
import { INSURANCE_BADGES } from '@/lib/facts';
import { breadcrumbSchema } from '@/lib/seo';

export const metadata: Metadata = {
    title: 'Insurance & Self-Pay',
    description:
        'In-network with Delta Dental, Cigna, Aetna, MetLife, Guardian, BCBS, and UnitedHealthcare PPO plans. Self-pay prices are listed on every service page — no surprise fees.',
    alternates: { canonical: '/insurance' },
};

export default function Insurance() {
    return (
        <div className="mx-auto max-w-3xl px-4 py-8">
            <JsonLd schema={breadcrumbSchema([{ label: 'Home', href: '/' }, { label: 'Insurance', href: '/insurance' }])} />
            <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Insurance' }]} />

            <h1 className="text-3xl font-bold text-zinc-900">Insurance & self-pay</h1>
            <p className="mt-4 leading-relaxed text-zinc-700">
                We are in-network with most major PPO plans. Preventive visits (exams and cleanings) are typically covered 100% by those plans, and we
                verify your benefits before treatment so there are never surprises at checkout.
            </p>

            <section className="mt-8">
                <SectionHeading title="Plans we work with" />
                <ul className="grid gap-2 sm:grid-cols-2">
                    {INSURANCE_BADGES.map((badge) => (
                        <li key={badge} className="rounded-xl border border-zinc-200 bg-white px-4 py-3 text-sm font-medium text-zinc-700">
                            {badge}
                        </li>
                    ))}
                </ul>
            </section>

            <section className="mt-10">
                <SectionHeading title="No insurance? No problem." />
                <TrustSignals />
                <p className="mt-4 text-sm text-zinc-600">
                    Self-pay prices are listed openly on{' '}
                    <a href="/services" className="font-semibold text-teal-800 hover:underline">
                        every service page
                    </a>
                    : a routine exam and cleaning is $120, a first visit with X-rays is $99, and an emergency toothache exam is $89. You always know the
                    cost before we start.
                </p>
            </section>

            <section className="mt-10">
                <CtaBlock />
            </section>
        </div>
    );
}
