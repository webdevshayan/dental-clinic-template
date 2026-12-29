import Link from 'next/link';
import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import React from 'react';

import { CLINIC } from '@/lib/facts';

export const metadata: Metadata = {
    title: 'Patient Portal',
    robots: { index: false, follow: false },
};

const NAV = [
    { href: '/portal', label: 'Upcoming' },
    { href: '/portal/history', label: 'History' },
    { href: '/portal/profile', label: 'Profile' },
];

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
    const store = await cookies();
    const signedIn = Boolean(store.get('patient_session')?.value);

    return (
        <div className="mx-auto max-w-3xl px-4 py-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-teal-700">PATIENT PORTAL · {CLINIC.city.toUpperCase()} TX</p>
                    <h1 className="mt-1 text-2xl font-bold text-spruce">My dental visits</h1>
                </div>
                <nav aria-label="Portal" className="flex items-center gap-1 rounded-full border border-ink/10 bg-white p-1 text-sm">
                    {NAV.map((item) => (
                        <Link
                            key={item.href}
                            href={item.href}
                            className="rounded-full px-3.5 py-1.5 text-spruce/70 hover:bg-ink/5 hover:text-spruce"
                        >
                            {item.label}
                        </Link>
                    ))}
                </nav>
            </div>

            <div className="mt-6">{children}</div>

            {!signedIn && (
                <p className="mt-6 text-center text-sm text-zinc-500">
                    <Link href="/portal/login" className="font-semibold text-teal-800 hover:underline">
                        Sign in
                    </Link>{' '}
                    or{' '}
                    <Link href="/portal/register" className="font-semibold text-teal-800 hover:underline">
                        create an account
                    </Link>{' '}
                    to see your visits.
                </p>
            )}
        </div>
    );
}
