'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

import { CLINIC, DEMO_ADMIN, DEMO_MODE } from '@/lib/facts';
import { detectAiReferrerOnce, track } from '@/lib/analytics';

const NAV = [
    { href: '/services', label: 'Services & prices' },
    { href: '/about', label: 'About' },
    { href: '/insurance', label: 'Insurance' },
    { href: '/faq', label: 'FAQ' },
    { href: '/contact', label: 'Contact' },
];

function DemoBar() {
    if (!DEMO_MODE) {
        return null;
    }

    const loginAsAdmin = () => {
        track('cta_click', { label: 'demo_login_as_admin' });
        window.location.href = '/api/demo/login';
    };

    return (
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 bg-zinc-900 px-4 py-2 text-center text-xs text-zinc-300">
            <span>
                <strong className="font-semibold text-white">Demo mode</strong> — data resets hourly. Nothing you change here is permanent.
            </span>
            <span className="hidden sm:inline">
                Clinic admin: <code className="text-zinc-100">{DEMO_ADMIN.email}</code> /{' '}
                <code className="text-zinc-100">{DEMO_ADMIN.password}</code>
            </span>
            <button
                type="button"
                onClick={loginAsAdmin}
                className="rounded bg-teal-600 px-2.5 py-1 font-semibold text-white transition hover:bg-teal-500 focus:outline-2 focus:outline-offset-2 focus:outline-teal-500"
            >
                Login as Clinic Admin
            </button>
        </div>
    );
}

export function Header() {
    const pathname = usePathname();

    useEffect(() => {
        detectAiReferrerOnce();
    }, []);

    return (
        <>
            <DemoBar />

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
                                className={`rounded px-3 py-1.5 text-sm hover:bg-zinc-100 ${
                                    pathname === item.href ? 'bg-zinc-100 font-semibold text-teal-800' : 'text-zinc-600'
                                }`}
                            >
                                {item.label}
                            </Link>
                        ))}
                    </nav>

                    <a
                        href={`tel:${CLINIC.phone}`}
                        onClick={() => track('cta_click', { label: 'header_phone' })}
                        className="hidden rounded-lg bg-teal-600 px-3 py-2 text-sm font-semibold text-white hover:bg-teal-700 sm:block"
                    >
                        Call {CLINIC.phone}
                    </a>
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
                    className="rounded-lg border border-teal-700 px-4 py-2.5 text-sm font-semibold text-teal-800"
                >
                    Call
                </a>
                <Link
                    href="/book"
                    onClick={() => track('cta_click', { label: 'sticky_book' })}
                    className="grow rounded-lg bg-teal-700 px-4 py-2.5 text-center text-sm font-semibold text-white"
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
