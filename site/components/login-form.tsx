'use client';

import { useActionState } from 'react';

import { loginAction } from '@/app/admin/actions';
import { DEMO_ADMIN, DEMO_MODE } from '@/lib/facts';

export default function LoginForm() {
    const [state, formAction, pending] = useActionState(loginAction, undefined);

    return (
        <div className="w-full max-w-sm">
            <div className="rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm">
                <h1 className="text-lg font-bold text-zinc-900">Bright Smiles Family Dentistry — Admin</h1>
                <p className="mt-1 text-sm text-zinc-500">Clinic owner access only.</p>

                {state?.error && (
                    <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
                        {state.error}
                    </p>
                )}

                <form action={formAction} className="mt-6 space-y-4">
                    <div>
                        <label htmlFor="email" className="block text-sm font-medium text-zinc-700">
                            Email
                        </label>
                        <input id="email" name="email" type="email" autoComplete="email" required className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm" />
                    </div>
                    <div>
                        <label htmlFor="password" className="block text-sm font-medium text-zinc-700">
                            Password
                        </label>
                        <input id="password" name="password" type="password" autoComplete="current-password" required className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm" />
                    </div>
                    <button
                        type="submit"
                        disabled={pending}
                        className="w-full rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                    >
                        {pending ? 'Signing in…' : 'Sign in'}
                    </button>
                </form>
            </div>

            {DEMO_MODE && (
                <p className="mt-4 text-center text-xs text-zinc-500">
                    Demo credentials: <span className="font-mono">{DEMO_ADMIN.email}</span> / <span className="font-mono">{DEMO_ADMIN.password}</span>
                </p>
            )}
        </div>
    );
}
