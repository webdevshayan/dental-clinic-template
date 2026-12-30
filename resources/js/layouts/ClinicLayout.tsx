import { Head, Link, router, usePage } from '@inertiajs/react';
import type { ReactNode } from 'react';

interface ClinicFacts {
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

interface SharedProps {
    name: string;
    auth: { user: { id: number; name: string; role: string } | null };
    clinic: ClinicFacts;
    demoMode: boolean;
    demoAdmin: { email: string; password: string } | null;
    status?: string | null;
}

export function useShared(): SharedProps {
    return usePage().props as unknown as SharedProps;
}

const nav = [
    { href: '/services', label: 'Services & prices' },
    { href: '/about', label: 'About' },
    { href: '/insurance', label: 'Insurance' },
    { href: '/faq', label: 'FAQ' },
    { href: '/contact', label: 'Contact' },
];

function DemoBar() {
    const { demoMode, demoAdmin } = useShared();

    if (!demoMode || !demoAdmin) {
        return null;
    }

    // POST with Inertia so CSRF is handled; the server logs in with the seeded
    // demo credentials and redirects into the dashboard.
    const loginAsAdmin = () => {
        router.post('/demo/login', {});
    };

    return (
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 bg-zinc-900 px-4 py-2 text-center text-xs text-zinc-300">
            <span>
                <strong className="font-semibold text-white">Demo mode</strong> — data resets hourly. Nothing you change
                here is permanent.
            </span>
            <span className="hidden sm:inline">
                Clinic admin: <code className="text-zinc-100">{demoAdmin.email}</code> /{' '}
                <code className="text-zinc-100">{demoAdmin.password}</code>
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

export default function ClinicLayout({ children }: { children: ReactNode }) {
    const { clinic, auth } = useShared();

    const siteTitle = 'Bright Smiles Family Dentistry — modern, gentle dental care';
    const siteDescription =
        'Bright Smiles Family Dentistry — modern, gentle dental care for the whole family in Austin, TX. ' +
        'Transparent self-pay pricing, most PPO insurance accepted, and same-day emergency slots. ' +
        'Book online in under two minutes.';

    return (
        <div className="flex min-h-screen flex-col bg-white text-zinc-900">
            <Head>
                <meta head-key="description" name="description" content={siteDescription} />
                <meta head-key="og:title" property="og:title" content={siteTitle} />
                <meta head-key="og:description" property="og:description" content={siteDescription} />
                <meta head-key="og:type" property="og:type" content="website" />
                <meta head-key="twitter:card" name="twitter:card" content="summary" />
                <meta head-key="twitter:title" name="twitter:title" content={siteTitle} />
                <meta head-key="twitter:description" name="twitter:description" content={siteDescription} />
                <link head-key="favicon" rel="icon" href="/favicon.ico" type="image/x-icon" />
            </Head>

            <DemoBar />

            <header className="sticky top-0 z-40 border-b border-zinc-100 bg-white/95 backdrop-blur">
                <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
                    <Link href="/" className="flex items-center gap-2 font-semibold text-zinc-900">
                        <span
                            aria-hidden
                            className="flex h-8 w-8 items-center justify-center rounded-full bg-teal-600 text-sm text-white"
                        >
                            BS
                        </span>
                        <span className="leading-tight">
                            {clinic.name}
                            <span className="block text-xs font-normal text-zinc-500">
                                Family &amp; general dentistry
                            </span>
                        </span>
                    </Link>

                    <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
                        {nav.map((item) => (
                            <Link
                                key={item.href}
                                href={item.href}
                                className="rounded px-3 py-2 text-sm text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-900"
                            >
                                {item.label}
                            </Link>
                        ))}
                    </nav>

                    <div className="flex items-center gap-2">
                        {auth.user ? (
                            <Link
                                href="/admin"
                                className="rounded-lg border border-zinc-200 px-3 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-50"
                            >
                                Admin dashboard
                            </Link>
                        ) : null}
                        <Link
                            href="/book"
                            className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-500 focus:outline-2 focus:outline-offset-2 focus:outline-teal-600"
                        >
                            Book appointment
                        </Link>
                    </div>
                </div>
            </header>

            <main className="flex-1">{children}</main>

            <footer className="border-t border-zinc-100 bg-zinc-50">
                <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-3">
                    <div>
                        <p className="font-semibold">{clinic.name}</p>
                        <p className="mt-2 text-sm text-zinc-600">
                            {clinic.street}
                            <br />
                            {clinic.city}, {clinic.state} {clinic.zip}
                        </p>
                        <p className="mt-2 text-sm text-zinc-600">
                            <a className="underline hover:text-zinc-900" href={`tel:${clinic.phone}`}>
                                {clinic.phone}
                            </a>
                            <br />
                            <a className="underline hover:text-zinc-900" href={`mailto:${clinic.email}`}>
                                {clinic.email}
                            </a>
                        </p>
                    </div>
                    <div>
                        <p className="text-sm font-semibold">Pages</p>
                        <ul className="mt-2 space-y-1 text-sm text-zinc-600">
                            {nav.map((item) => (
                                <li key={item.href}>
                                    <Link className="hover:text-zinc-900 hover:underline" href={item.href}>
                                        {item.label}
                                    </Link>
                                </li>
                            ))}
                            <li>
                                <Link className="hover:text-zinc-900 hover:underline" href="/book">
                                    Book online
                                </Link>
                            </li>
                        </ul>
                    </div>
                    <div>
                        <p className="text-sm font-semibold">Good to know</p>
                        <ul className="mt-2 space-y-1 text-sm text-zinc-600">
                            <li>Same-day emergency slots every working day</li>
                            <li>Most PPO insurance accepted</li>
                            <li>Transparent self-pay pricing</li>
                            <li>
                                <Link className="underline hover:text-zinc-900" href="/llms.txt">
                                    Machine-readable site facts
                                </Link>
                            </li>
                        </ul>
                    </div>
                </div>
                <div className="border-t border-zinc-200 py-4 text-center text-xs text-zinc-500">
                    Demo template — sample content for a fictional practice.
                </div>
            </footer>

            <div className="sticky bottom-0 z-40 border-t border-zinc-100 bg-white/95 p-3 backdrop-blur md:hidden">
                <div className="flex gap-2">
                    <a
                        href={`tel:${clinic.phone}`}
                        className="flex-1 rounded-lg border border-zinc-200 py-2.5 text-center text-sm font-semibold text-zinc-700"
                    >
                        Call clinic
                    </a>
                    <Link
                        href="/book"
                        className="flex-1 rounded-lg bg-teal-600 py-2.5 text-center text-sm font-semibold text-white"
                    >
                        Book appointment
                    </Link>
                </div>
            </div>
        </div>
    );
}
