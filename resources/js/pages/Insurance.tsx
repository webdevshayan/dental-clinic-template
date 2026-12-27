import { Head } from '@inertiajs/react';

import ClinicLayout from '../layouts/ClinicLayout';
import { Breadcrumbs, CtaBlock, SectionHeading, type FactsView } from '../components/storefront';

interface Props {
    insurance: string[];
    facts: FactsView;
}

export default function Insurance({ insurance, facts }: Props) {
    return (
        <ClinicLayout>
            <Head title="Insurance & Self-Pay" />

            <div className="mx-auto max-w-3xl px-4 py-10">
                <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Insurance' }]} />

                <h1 className="mt-4 text-3xl font-bold tracking-tight text-zinc-900">
                    Insurance &amp; self-pay, explained plainly
                </h1>

                <div className="mt-6">
                    <SectionHeading
                        title="Plans we work with"
                        lead="We are in-network with most major PPO plans. Bring your card and we verify benefits before treatment — you know your cost before we start."
                    />
                    <ul className="mt-6 grid gap-2 sm:grid-cols-2">
                        {insurance.map((carrier) => (
                            <li
                                key={carrier}
                                className="rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm font-medium text-zinc-700"
                            >
                                {carrier}
                            </li>
                        ))}
                    </ul>
                </div>

                <div className="mt-10 space-y-4 text-sm leading-relaxed text-zinc-700">
                    <h2 className="text-lg font-semibold text-zinc-900">No insurance? No problem.</h2>
                    <p>
                        Every service page lists the real self-pay price — that is the number you pay, with no hidden
                        fees added at checkout. A routine exam and cleaning is $120, a first visit with X-rays is $99,
                        and an emergency exam is $89.
                    </p>
                    <h2 className="text-lg font-semibold text-zinc-900">How verification works</h2>
                    <p>
                        When you book with insurance, we run your benefits before the visit and tell you your expected
                        share. If anything changes mid-treatment, we stop and talk to you first. You will never discover
                        a cost on the way out that you did not hear about on the way in.
                    </p>
                </div>

                <div className="mt-10">
                    <CtaBlock facts={facts} />
                </div>
            </div>
        </ClinicLayout>
    );
}
