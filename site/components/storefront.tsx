import Link from 'next/link';
import type { ReactNode } from 'react';

import { CLINIC, WEEKDAYS } from '@/lib/facts';

/** Storefront content modules shared across pages (AEO/SXO layer). */

export function AnswerBlock({ answer, children }: { answer: string; children?: ReactNode }) {
    if (!answer) {
        return <>{children}</>;
    }

    return (
        <div className="rounded-2xl border border-teal-100 bg-teal-50/60 p-4">
            <p className="text-sm leading-relaxed text-teal-950">{answer}</p>
            {children}
        </div>
    );
}

export function FaqList({ faqs }: { faqs: [string, string][] }) {
    return (
        <div className="divide-y divide-zinc-100 rounded-2xl border border-zinc-200 bg-white">
            {faqs.map(([question, answer]) => (
                <details key={question} className="group px-4 py-3">
                    <summary className="cursor-pointer list-none text-sm font-semibold text-zinc-800 marker:hidden">
                        <span className="mr-2 text-teal-700 group-open:rotate-90 inline-block transition">▸</span>
                        {question}
                    </summary>
                    <p className="mt-2 pl-6 text-sm leading-relaxed text-zinc-600">{answer}</p>
                </details>
            ))}
        </div>
    );
}

export function Breadcrumbs({ items }: { items: { label: string; href?: string }[] }) {
    return (
        <nav aria-label="Breadcrumb" className="mb-6 text-xs text-zinc-500">
            <ol className="flex flex-wrap items-center gap-1">
                {items.map((item, index) => (
                    <li key={item.label} className="flex items-center gap-1">
                        {index > 0 && <span aria-hidden>/</span>}
                        {item.href ? (
                            <Link href={item.href} className="hover:underline">
                                {item.label}
                            </Link>
                        ) : (
                            <span className="text-zinc-700">{item.label}</span>
                        )}
                    </li>
                ))}
            </ol>
        </nav>
    );
}

export function TrustSignals() {
    return (
        <ul className="grid gap-3 sm:grid-cols-3">
            {[
                ['Transparent pricing', 'Every price is listed. No surprise fees, ever.'],
                ['Same-day emergencies', 'Slots held daily for toothaches and broken teeth.'],
                ['Family friendly', 'Kids age 1+, gentle first visits, honest advice.'],
            ].map(([title, body]) => (
                <li key={title} className="rounded-2xl border border-zinc-200 bg-white p-4">
                    <p className="text-sm font-semibold text-zinc-900">{title}</p>
                    <p className="mt-1 text-sm text-zinc-600">{body}</p>
                </li>
            ))}
        </ul>
    );
}

export function SectionHeading({ title, lead }: { title: string; lead?: string }) {
    return (
        <div className="mb-4">
            <h2 className="text-lg font-bold text-zinc-900">{title}</h2>
            {lead && <p className="mt-1 text-sm text-zinc-600">{lead}</p>}
        </div>
    );
}

export function HoursTable({ hours }: { hours: { weekday: number; opens_at_minutes: number; closes_at_minutes: number; closed: boolean }[] }) {
    const format = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

    return (
        <table className="min-w-full divide-y divide-zinc-100 text-sm">
            <tbody>
                {hours.map((row) => (
                    <tr key={row.weekday}>
                        <th scope="row" className="py-2 pr-4 text-left font-medium text-zinc-800">
                            {WEEKDAYS[row.weekday] ?? `Day ${row.weekday}`}
                        </th>
                        <td className="py-2 text-zinc-600">{row.closed ? 'Closed' : `${format(row.opens_at_minutes)} – ${format(row.closes_at_minutes)}`}</td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}

export function CtaBlock() {
    return (
        <div className="rounded-2xl bg-teal-700 p-6 text-white">
            <h2 className="text-lg font-bold">Ready when you are</h2>
            <p className="mt-1 text-sm text-teal-50">
                Book online in about a minute, or call {CLINIC.phone} — we hold same-day emergency slots every working day.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
                <Link href="/book" className="rounded-lg bg-white px-4 py-2 text-sm font-semibold text-teal-800 hover:bg-teal-50">
                    Book Appointment
                </Link>
                <Link
                    href="/book?service=toothache-emergency-exam"
                    className="rounded-lg border border-white/60 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10"
                >
                    Emergency Dental Visit
                </Link>
            </div>
        </div>
    );
}

export function SourceCitations({ sources }: { sources: { title: string; url: string; publisher: string }[] }) {
    if (sources.length === 0) {
        return null;
    }

    return (
        <div className="mt-8 text-xs text-zinc-500">
            <p className="font-semibold uppercase tracking-wide">Sources</p>
            <ul className="mt-2 space-y-1">
                {sources.map((source) => (
                    <li key={source.url}>
                        <a href={source.url} rel="nofollow noopener" target="_blank" className="hover:underline">
                            {source.title} — {source.publisher}
                        </a>
                    </li>
                ))}
            </ul>
        </div>
    );
}

export function JsonLd({ schema }: { schema: Record<string, unknown> }) {
    return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />;
}
