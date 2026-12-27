import { Link, router, usePage } from '@inertiajs/react';
import { useState, type ReactNode } from 'react';

interface AdminSharedProps {
    name: string;
    auth: { user: { id: number; name: string; role: string } | null };
    clinic: { name: string; timezone: string };
    demoMode: boolean;
}

const NAV = [
    { href: '/admin/dashboard', label: 'Dashboard' },
    { href: '/admin/appointments', label: 'Appointments' },
    { href: '/admin/services', label: 'Services' },
    { href: '/admin/dentists', label: 'Providers' },
    { href: '/admin/hours', label: 'Hours & holidays' },
];

export default function AdminLayout({ title, children }: { title: string; children: ReactNode }) {
    const { auth, clinic, demoMode } = usePage().props as unknown as AdminSharedProps;
    const [loggingOut, setLoggingOut] = useState(false);

    const logout = (event: React.FormEvent) => {
        event.preventDefault();
        setLoggingOut(true);
        router.post('/logout', {}, { onFinish: () => setLoggingOut(false) });
    };

    return (
        <div className="min-h-screen bg-zinc-100">
            <header className="border-b border-zinc-200 bg-zinc-900 text-zinc-100">
                <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3">
                    <span className="text-sm font-semibold tracking-wide">
                        {clinic.name}
                        <span className="ml-2 rounded bg-teal-600 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">
                            Admin
                        </span>
                    </span>

                    <nav
                        aria-label="Admin"
                        className="order-3 -mx-1 w-full overflow-x-auto sm:order-2 sm:mx-0 sm:w-auto"
                    >
                        <ul className="flex items-center gap-1 whitespace-nowrap px-1 text-sm">
                            {NAV.map((item) => (
                                <li key={item.href}>
                                    <Link
                                        href={item.href}
                                        className="block rounded px-2 py-1 text-zinc-300 hover:bg-zinc-800 hover:text-white"
                                    >
                                        {item.label}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </nav>

                    <div className="ml-auto flex items-center gap-3 text-xs sm:order-3">
                        {demoMode && (
                            <span className="rounded bg-amber-500/20 px-2 py-1 font-semibold text-amber-300">
                                Demo data resets hourly
                            </span>
                        )}
                        <Link href="/" className="text-zinc-300 underline-offset-2 hover:underline">
                            View site
                        </Link>
                        <span className="text-zinc-400">
                            {auth.user?.name} ({auth.user?.role})
                        </span>
                        <form onSubmit={logout}>
                            <button
                                type="submit"
                                disabled={loggingOut}
                                className="rounded bg-zinc-700 px-2 py-1 font-medium text-white hover:bg-zinc-600 disabled:opacity-50"
                            >
                                Log out
                            </button>
                        </form>
                    </div>
                </div>
            </header>

            <main className="mx-auto max-w-7xl px-4 py-8">
                <h1 className="text-xl font-bold text-zinc-900">{title}</h1>
                <p className="mt-1 text-sm text-zinc-500">
                    Fixed clinic templates only — pages, layout, and code are locked. No page builders, no custom HTML,
                    no theme editing.
                </p>
                <div className="mt-6">{children}</div>
            </main>
        </div>
    );
}
