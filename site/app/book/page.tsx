import type { Metadata } from 'next';

import BookFunnel from '@/components/book-funnel';
import { Breadcrumbs, JsonLd } from '@/components/storefront';
import { activeDentists, activeServices } from '@/lib/db';
import { breadcrumbSchema } from '@/lib/seo';

export const metadata: Metadata = {
    title: 'Book an Appointment Online',
    description:
        'Pick a service, pick a live open slot, and confirm — booking takes about a minute. Same-day emergency slots are held every working day for toothaches and broken teeth.',
    alternates: { canonical: '/book' },
};

export const dynamic = 'force-dynamic';

/** The next 14 clinic-open calendar days (Sundays closed) as YYYY-MM-DD in clinic-local time. */
function openDays(count: number): string[] {
    const days: string[] = [];
    const cursor = new Date();

    while (days.length < count) {
        cursor.setDate(cursor.getDate() + 1);

        const parts = new Intl.DateTimeFormat('en-CA', {
            timeZone: 'America/Chicago',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
        }).formatToParts(cursor);
        const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
        const day = `${get('year')}-${get('month')}-${get('day')}`;

        // Skip Sundays (closed); holiday closures surface as empty slot lists.
        if (new Date(`${day}T12:00:00Z`).getUTCDay() !== 0) {
            days.push(day);
        }
    }

    return days;
}

export default async function Book({ searchParams }: { searchParams: Promise<{ service?: string }> }) {
    const { service } = await searchParams;
    const [services, dentists] = await Promise.all([activeServices(), activeDentists()]);

    return (
        <div className="mx-auto max-w-3xl px-4 py-8">
            <JsonLd schema={breadcrumbSchema([{ label: 'Home', href: '/' }, { label: 'Book', href: '/book' }])} />
            <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Book an appointment' }]} />

            <h1 className="text-3xl font-bold text-zinc-900">Book an appointment</h1>
            <p className="mt-2 text-zinc-600">Three steps, about a minute. You&apos;ll get instant confirmation — no phone tag.</p>

            <div className="mt-8 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6">
                <BookFunnel
                    services={services.map(({ id, slug, name, price_cents, duration_minutes, new_patient_only }) => ({
                        id,
                        slug,
                        name,
                        price_cents,
                        duration_minutes,
                        new_patient_only,
                    }))}
                    dentists={dentists.map(({ id, name }) => ({ id, name }))}
                    days={openDays(14)}
                    preselected={service ?? null}
                />
            </div>
        </div>
    );
}
