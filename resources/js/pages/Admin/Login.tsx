import { Head, useForm } from '@inertiajs/react';

import { useShared } from '../../layouts/ClinicLayout';

interface Props {
    status?: string | null;
}

export default function Login({ status }: Props) {
    const { clinic, demoAdmin, demoMode } = useShared();

    const form = useForm({ email: '', password: '' });

    const submit = (event: React.FormEvent) => {
        event.preventDefault();
        form.post('/admin/login', { onError: () => form.reset('password') });
    };

    return (
        <div className="flex min-h-screen items-center justify-center bg-zinc-100 px-4">
            <Head title={`Admin sign in · ${clinic.name}`} />

            <div className="w-full max-w-sm">
                <div className="rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm">
                    <h1 className="text-lg font-bold text-zinc-900">{clinic.name} — Admin</h1>
                    <p className="mt-1 text-sm text-zinc-500">Clinic owner access only.</p>

                    {status && (
                        <p className="mt-4 rounded-lg bg-teal-50 px-3 py-2 text-sm text-teal-800" role="status">
                            {status}
                        </p>
                    )}

                    <form className="mt-6 space-y-4" onSubmit={submit}>
                        <div>
                            <label htmlFor="email" className="block text-sm font-medium text-zinc-700">
                                Email
                            </label>
                            <input
                                id="email"
                                name="email"
                                type="email"
                                autoComplete="email"
                                required
                                value={form.data.email}
                                onChange={(event) => form.setData('email', event.target.value)}
                                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-teal-600 focus:ring-1 focus:ring-teal-600 focus:outline-none"
                            />
                            {form.errors.email && <p className="mt-1 text-xs text-red-600">{form.errors.email}</p>}
                        </div>

                        <div>
                            <label htmlFor="password" className="block text-sm font-medium text-zinc-700">
                                Password
                            </label>
                            <input
                                id="password"
                                name="password"
                                type="password"
                                autoComplete="current-password"
                                required
                                value={form.data.password}
                                onChange={(event) => form.setData('password', event.target.value)}
                                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-teal-600 focus:ring-1 focus:ring-teal-600 focus:outline-none"
                            />
                            {form.errors.password && (
                                <p className="mt-1 text-xs text-red-600">{form.errors.password}</p>
                            )}
                        </div>

                        <button
                            type="submit"
                            disabled={form.processing}
                            className="w-full rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                        >
                            {form.processing ? 'Signing in…' : 'Sign in'}
                        </button>
                    </form>
                </div>

                {demoMode && demoAdmin && (
                    <p className="mt-4 text-center text-xs text-zinc-500">
                        Demo credentials: <span className="font-mono">{demoAdmin.email}</span> /{' '}
                        <span className="font-mono">{demoAdmin.password}</span>
                    </p>
                )}
            </div>
        </div>
    );
}
