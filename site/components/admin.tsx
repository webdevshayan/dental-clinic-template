import Link from 'next/link';

import { logoutAction } from '@/app/admin/actions';
import { CLINIC, DEMO_MODE } from '@/lib/facts';

export function AdminChrome({ email, title, children }: { email: string; title: string; children: React.ReactNode }) {
    const nav = [
        { href: '/admin/dashboard', label: 'Dashboard' },
        { href: '/admin/appointments', label: 'Appointments' },
        { href: '/admin/services', label: 'Services' },
        { href: '/admin/dentists', label: 'Providers' },
        { href: '/admin/hours', label: 'Hours & holidays' },
    ];

    return (
        <div className="min-h-screen bg-zinc-100">
            <header className="border-b border-zinc-200 bg-zinc-900 text-zinc-100">
                <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3">
                    <span className="text-sm font-semibold tracking-wide">
                        {CLINIC.name}
                        <span className="ml-2 rounded bg-teal-600 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">Admin</span>
                    </span>

                    <nav aria-label="Admin" className="order-3 -mx-1 w-full overflow-x-auto sm:order-2 sm:mx-0 sm:w-auto">
                        <ul className="flex items-center gap-1 whitespace-nowrap px-1 text-sm">
                            {nav.map((item) => (
                                <li key={item.href}>
                                    <Link href={item.href} className="block rounded px-2 py-1 text-zinc-300 hover:bg-zinc-800 hover:text-white">
                                        {item.label}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </nav>

                    <div className="ml-auto flex items-center gap-3 text-xs sm:order-3">
                        {DEMO_MODE && (
                            <span className="rounded bg-amber-500/20 px-2 py-1 font-semibold text-amber-300">Demo data resets hourly</span>
                        )}
                        <Link href="/" className="text-zinc-300 underline-offset-2 hover:underline">
                            View site
                        </Link>
                        <span className="text-zinc-400">{email}</span>
                        <form action={logoutAction}>
                            <button type="submit" className="rounded bg-zinc-700 px-2 py-1 font-medium text-white hover:bg-zinc-600">
                                Log out
                            </button>
                        </form>
                    </div>
                </div>
            </header>

            <main className="mx-auto max-w-7xl px-4 py-8">
                <h1 className="text-xl font-bold text-zinc-900">{title}</h1>
                <p className="mt-1 text-sm text-zinc-500">
                    Fixed clinic templates only — pages, layout, and code are locked. No page builders, no custom HTML, no theme editing.
                </p>
                <div className="mt-6">{children}</div>
            </main>
        </div>
    );
}

export const adminField =
    'mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-teal-600 focus:ring-1 focus:ring-teal-600 focus:outline-none';
