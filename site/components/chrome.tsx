'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

import { CLINIC } from '@/lib/facts';
import { detectAiReferrerOnce, track } from '@/lib/analytics';

const NAV = [
    { href: '/services', label: 'Services & prices' },
    { href: '/about', label: 'About' },
    { href: '/insurance', label: 'Insurance' },
    { href: '/faq', label: 'FAQ' },
    { href: '/contact', label: 'Contact' },
];

export function Header() {
    const pathname = usePathname();

    useEffect(() => {
        detectAiReferrerOnce();
    }, []);

    return (
        <>
            <header className="sticky top-0 z-40 border-b border-zinc-100 bg-white/95 backdrop-blur">
                <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
                    <Link href="/" className="flex items-center gap-2 font-semibold text-zinc-900">
                        <span aria-hidden className="flex h-8 w-8 items-center justify-center rounded-full bg-teal-600 text-sm text-white">
                            BS
                        </span>
                        {CLINIC.name}
                    </Link>

                    <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
                        {NAV.map((item) => (
                            <Link
                                key={item.href}
                                href={item.href}
                                className={`rounded-full px-3.5 py-1.5 text-sm transition ${
                                    pathname === item.href ? 'bg-ink font-semibold text-cream' : 'text-spruce/70 hover:bg-ink/5'
                                }`}
                            >
                                {item.label}
                            </Link>
                        ))}
                    </nav>

                    <div className="hidden items-center gap-2 sm:flex">
                        <Link
                            href="/portal"
                            className="rounded-full border border-ink/15 px-3.5 py-1.5 text-sm font-semibold text-spruce hover:border-teal-600 hover:text-teal-800"
                        >
                            Patient sign in
                        </Link>
                        <a
                            href={`tel:${CLINIC.phone}`}
                            onClick={() => track('cta_click', { label: 'header_phone' })}
                            className="rounded-full bg-teal-700 px-4 py-1.5 text-sm font-semibold text-white hover:bg-teal-800"
                        >
                            Call {CLINIC.phone}
                        </a>
                    </div>
                </div>
            </header>
        </>
    );
}

export function MobileBookingBar() {
    const pathname = usePathname();

    if (pathname.startsWith('/admin')) {
        return null;
    }

    return (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-zinc-200 bg-white p-3 shadow-lg md:hidden">
            <div className="flex items-center gap-2">
                <a
                    href={`tel:${CLINIC.phone}`}
                    onClick={() => track('cta_click', { label: 'sticky_phone' })}
                    className="rounded-full border border-teal-700 px-5 py-2.5 text-sm font-semibold text-teal-800"
                >
                    Call
                </a>
                <Link
                    href="/book"
                    onClick={() => track('cta_click', { label: 'sticky_book' })}
                    className="grow rounded-full bg-teal-700 px-4 py-2.5 text-center text-sm font-semibold text-white"
                >
                    Book Appointment
                </Link>
            </div>
        </div>
    );
}

export function Footer(): React.ReactElement {
    return (
        <footer className="mt-16 border-t border-zinc-100 bg-zinc-50 pb-24 pt-10 md:pb-10">
            <div className="mx-auto grid max-w-6xl gap-8 px-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                    <p className="font-semibold text-zinc-900">{CLINIC.name}</p>
                    <p className="mt-2 text-sm text-zinc-600">
                        {CLINIC.street}
                        <br />
                        {CLINIC.city}, {CLINIC.state} {CLINIC.zip}
                    </p>
                </div>
                <div>
                    <p className="font-semibold text-zinc-900">Contact</p>
                    <p className="mt-2 text-sm text-zinc-600">
                        <a href={`tel:${CLINIC.phone}`} className="hover:underline">
                            {CLINIC.phone}
                        </a>
                        <br />
                        <a href={`mailto:${CLINIC.email}`} className="hover:underline">
                            {CLINIC.email}
                        </a>
                    </p>
                </div>
                <div>
                    <p className="font-semibold text-zinc-900">Patients</p>
                    <ul className="mt-2 space-y-1 text-sm text-zinc-600">
                        {NAV.map((item) => (
                            <li key={item.href}>
                                <Link href={item.href} className="hover:underline">
                                    {item.label}
                                </Link>
                            </li>
                        ))}
                        <li>
                            <Link href="/portal" className="hover:underline">
                                Patient portal — my visits
                            </Link>
                        </li>
                    </ul>
                </div>
                <div>
                    <p className="font-semibold text-zinc-900">Emergency?</p>
                    <p className="mt-2 text-sm text-zinc-600">
                        We hold same-day emergency slots every working day. Call{' '}
                        <a href={`tel:${CLINIC.phone}`} className="font-medium text-teal-800 hover:underline">
                            {CLINIC.phone}
                        </a>{' '}
                        or book the toothache exam online.
                    </p>
                </div>
            </div>
            <p className="mx-auto mt-8 max-w-6xl px-4 text-xs text-zinc-400">
                © {new Date().getFullYear()} {CLINIC.legalName}. A demo template — all providers, prices, and reviews are fictional sample data.
            </p>
        </footer>
    );
}
