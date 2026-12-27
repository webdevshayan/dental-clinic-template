import { Head } from '@inertiajs/react';

import ClinicLayout from '../layouts/ClinicLayout';
import {
    Breadcrumbs,
    CtaBlock,
    FaqList,
    FreshnessBadge,
    SourceCitations,
    type FactsView,
} from '../components/storefront';

interface Props {
    faqs: [string, string][];
    facts: FactsView;
}

const updatedAt = '2026-12-28';

export default function Faq({ faqs, facts }: Props) {
    return (
        <ClinicLayout>
            <Head title="Frequently Asked Questions" />

            <div className="mx-auto max-w-3xl px-4 py-10">
                <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'FAQ' }]} />

                <h1 className="mt-4 text-3xl font-bold tracking-tight text-zinc-900">Frequently asked questions</h1>
                <p className="mt-2 text-sm text-zinc-600">
                    Straight answers about insurance, pricing, emergencies, and what visits are like. Anything else:
                    call {facts.phone}.
                </p>

                <div className="mt-8">
                    <FaqList faqs={faqs} />
                </div>

                <div className="mt-8 flex items-center justify-between">
                    <FreshnessBadge updatedAt={updatedAt} />
                </div>

                <div className="mt-6">
                    <SourceCitations
                        sources={[
                            {
                                title: 'MouthHealthy — dental care basics',
                                url: 'https://www.mouthhealthy.org/',
                                publisher: 'American Dental Association',
                            },
                            {
                                title: "Children's oral health",
                                url: 'https://www.aapd.org/',
                                publisher: 'American Academy of Pediatric Dentistry',
                            },
                        ]}
                    />
                </div>

                <div className="mt-10">
                    <CtaBlock facts={facts} />
                </div>
            </div>
        </ClinicLayout>
    );
}
