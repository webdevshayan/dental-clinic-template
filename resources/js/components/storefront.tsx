import { Link } from '@inertiajs/react';
import type { ReactNode } from 'react';

import { track } from '../lib/analytics';

export interface ServiceView {
    id: number;
    slug: string;
    name: string;
    description: string;
    answer_summary: string;
    category: string;
    price_cents: number;
    duration_minutes: number;
    new_patient_only: boolean;
}

export interface DentistView {
    id: number;
    name: string;
    credentials: string;
    bio: string;
    specialties: string[];
}

export interface HourView {
    id: number;
    weekday: number;
    opens_at_minutes: number;
    closes_at_minutes: number;
    closed: boolean;
}

export interface FactsView {
    name: string;
    legal_name: string;
    street: string;
    city: string;
    state: string;
    zip: string;
    phone: string;
    email: string;
    timezone: string;
    tagline: string;
}

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function priceLabel(cents: number): string {
    return `$${Math.round(cents / 100)}`;
}

export function durationLabel(minutes: number): string {
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;

    if (hours === 0) {
        return `${rest} min`;
    }

    return rest === 0 ? `${hours} hr` : `${hours} hr ${rest} min`;
}

const categoryLabels: Record<string, string> = {
    routine: 'Routine care',
    emergency: 'Emergency',
    restorative: 'Restorative',
    pediatric: 'Children',
    cosmetic: 'Cosmetic',
};

export function ServiceCard({ service }: { service: ServiceView }) {
    return (
        <article className="flex flex-col rounded-2xl border border-zinc-200 p-5 transition hover:border-teal-300 hover:shadow-sm">
            <div className="flex items-start justify-between gap-3">
                <h3 className="text-base font-semibold text-zinc-900">
                    <Link className="hover:underline" href={`/services/${service.slug}`}>
                        {service.name}
                    </Link>
                </h3>
                <span className="whitespace-nowrap rounded-full bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800">
                    {categoryLabels[service.category] ?? service.category}
                </span>
            </div>
            <p className="mt-2 line-clamp-2 text-sm text-zinc-600">{service.answer_summary}</p>
            <div className="mt-4 flex items-center justify-between border-t border-zinc-100 pt-3 text-sm">
                <span className="font-semibold text-zinc-900">
                    {priceLabel(service.price_cents)}
                    <span className="ml-1 font-normal text-zinc-500">· {durationLabel(service.duration_minutes)}</span>
                </span>
                <Link
                    href={`/services/${service.slug}`}
                    className="rounded-lg border border-teal-600 px-3 py-1.5 font-semibold text-teal-700 transition hover:bg-teal-600 hover:text-white"
                >
                    Details
                </Link>
            </div>
        </article>
    );
}

/** AEO: a 40–60 word direct answer up front, detail after. */
export function AnswerBlock({ answer, children }: { answer: string; children?: ReactNode }) {
    return (
        <section className="rounded-2xl border border-teal-100 bg-teal-50/60 p-5">
            <h2 className="sr-only">Quick answer</h2>
            <p className="text-lg font-medium leading-relaxed text-zinc-900">{answer}</p>
            {children ? <div className="mt-3 text-sm leading-relaxed text-zinc-700">{children}</div> : null}
        </section>
    );
}

export function FaqList({ faqs }: { faqs: [string, string][] }) {
    return (
        <div className="divide-y divide-zinc-100 rounded-2xl border border-zinc-200">
            {faqs.map(([question, answer]) => (
                <details key={question} className="group p-5 open:bg-zinc-50/60">
                    <summary className="cursor-pointer list-none text-base font-semibold text-zinc-900 marker:hidden">
                        <span className="mr-2 inline-block text-teal-600 transition group-open:rotate-90">→</span>
                        {question}
                    </summary>
                    <p className="mt-3 text-sm leading-relaxed text-zinc-700">{answer}</p>
                </details>
            ))}
        </div>
    );
}

export function Breadcrumbs({ items }: { items: { label: string; href?: string }[] }) {
    return (
        <nav aria-label="Breadcrumb" className="text-sm text-zinc-500">
            <ol className="flex flex-wrap items-center gap-1">
                {items.map((item, index) => (
                    <li key={item.label} className="flex items-center gap-1">
                        {index > 0 ? <span aria-hidden>/</span> : null}
                        {item.href ? (
                            <Link className="hover:text-zinc-900 hover:underline" href={item.href}>
                                {item.label}
                            </Link>
                        ) : (
                            <span aria-current="page" className="text-zinc-900">
                                {item.label}
                            </span>
                        )}
                    </li>
                ))}
            </ol>
        </nav>
    );
}

export function TrustSignals() {
    const signals = [
        'Transparent pricing — the listed price is the price',
        'Same-day emergency slots every working day',
        'Gentle, explanation-first care for nervous patients',
        'Most PPO insurance accepted, benefits verified before treatment',
    ];

    return (
        <ul className="grid gap-3 sm:grid-cols-2">
            {signals.map((signal) => (
                <li key={signal} className="flex items-start gap-2 text-sm text-zinc-700">
                    <span aria-hidden className="mt-0.5 font-bold text-teal-600">
                        ✓
                    </span>
                    {signal}
                </li>
            ))}
        </ul>
    );
}

export function CtaBlock({ facts }: { facts: FactsView }) {
    return (
        <section className="rounded-2xl bg-teal-700 px-6 py-8 text-center text-white">
            <h2 className="text-xl font-semibold">Ready when you are</h2>
            <p className="mx-auto mt-2 max-w-xl text-sm text-teal-100">
                Book online in under two minutes, or call {facts.phone} and talk to a human. Toothache? We hold same-day
                emergency slots every working day.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
                <Link
                    href="/book"
                    onClick={() => track('cta_click', { location: 'cta_block' })}
                    className="rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-teal-800 shadow-sm transition hover:bg-teal-50"
                >
                    Book appointment
                </Link>
                <a
                    href={`tel:${facts.phone}`}
                    onClick={() => track('cta_click', { location: 'cta_block_phone' })}
                    className="rounded-lg border border-teal-300 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-600"
                >
                    Call {facts.phone}
                </a>
            </div>
        </section>
    );
}

export function HoursTable({ hours }: { hours: HourView[] }) {
    return (
        <table className="w-full max-w-sm text-sm">
            <caption className="sr-only">Clinic opening hours</caption>
            <tbody className="divide-y divide-zinc-100">
                {hours.map((hour) => (
                    <tr key={hour.id}>
                        <th scope="row" className="py-2 text-left font-medium text-zinc-700">
                            {WEEKDAYS[hour.weekday]}
                        </th>
                        <td className="py-2 text-right text-zinc-600">
                            {hour.closed
                                ? 'Closed'
                                : `${minutesToTime(hour.opens_at_minutes)} – ${minutesToTime(hour.closes_at_minutes)}`}
                        </td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}

function minutesToTime(minutes: number): string {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    const period = h >= 12 ? 'PM' : 'AM';
    const display = h % 12 === 0 ? 12 : h % 12;

    return `${display}:${String(m).padStart(2, '0')} ${period}`;
}

export function FreshnessBadge({ updatedAt }: { updatedAt: string }) {
    return (
        <p className="text-xs text-zinc-500">
            Page reviewed <time dateTime={updatedAt}>{updatedAt}</time>
        </p>
    );
}

export function SectionHeading({ title, lead }: { title: string; lead?: string }) {
    return (
        <div className="max-w-2xl">
            <h2 className="text-2xl font-semibold tracking-tight text-zinc-900">{title}</h2>
            {lead ? <p className="mt-2 text-sm leading-relaxed text-zinc-600">{lead}</p> : null}
        </div>
    );
}

export function SourceCitations({ sources }: { sources: { title: string; url: string; publisher: string }[] }) {
    return (
        <section className="text-xs text-zinc-500">
            <h2 className="font-semibold text-zinc-700">Sources &amp; further reading</h2>
            <ul className="mt-2 list-inside list-disc space-y-1">
                {sources.map((source) => (
                    <li key={source.url}>
                        <a
                            className="underline hover:text-zinc-800"
                            href={source.url}
                            rel="noopener noreferrer"
                            target="_blank"
                        >
                            {source.title}
                        </a>{' '}
                        — {source.publisher}
                    </li>
                ))}
            </ul>
        </section>
    );
}
