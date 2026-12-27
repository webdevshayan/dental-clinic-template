import type { Metadata } from 'next';

import { createDentistAction } from '@/app/admin/actions';
import { DentistRow } from '@/components/admin-widgets';
import { AdminChrome, adminField } from '@/components/admin';
import { requireAdmin } from '@/lib/auth';
import { activeDentists, ensureReady } from '@/lib/db';

export const metadata: Metadata = {
    title: 'Admin · Providers',
    robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

export default async function AdminDentists() {
    const email = await requireAdmin();
    await ensureReady();

    const dentists = await activeDentists();

    return (
        <AdminChrome email={email} title="Providers">
            <div className="space-y-4">
                <details className="rounded-2xl border border-zinc-200 bg-white">
                    <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-teal-700">+ Add a provider</summary>
                    <form
                        className="grid gap-4 border-t border-zinc-100 p-4 sm:grid-cols-2"
                        action={async (formData: FormData) => {
                            'use server';
                            await createDentistAction(formData);
                        }}
                    >
                        <div>
                            <label htmlFor="dentist-name" className="block text-xs font-semibold text-zinc-600">
                                Name
                            </label>
                            <input id="dentist-name" name="name" required className={adminField} />
                        </div>
                        <div>
                            <label htmlFor="dentist-credentials" className="block text-xs font-semibold text-zinc-600">
                                Credentials (e.g. DDS, DMD)
                            </label>
                            <input id="dentist-credentials" name="credentials" required className={adminField} />
                        </div>
                        <div className="sm:col-span-2">
                            <label htmlFor="dentist-bio" className="block text-xs font-semibold text-zinc-600">
                                Bio
                            </label>
                            <textarea id="dentist-bio" name="bio" rows={4} required className={adminField} />
                        </div>
                        <div>
                            <label htmlFor="dentist-specialties" className="block text-xs font-semibold text-zinc-600">
                                Specialties (comma-separated, up to 6)
                            </label>
                            <input id="dentist-specialties" name="specialties" className={adminField} />
                        </div>
                        <div>
                            <label htmlFor="dentist-order" className="block text-xs font-semibold text-zinc-600">
                                Display order
                            </label>
                            <input id="dentist-order" name="sort_order" type="number" min={0} max={1000} defaultValue={10} className={adminField} />
                        </div>
                        <div className="sm:col-span-2">
                            <button type="submit" className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800">
                                Create provider
                            </button>
                        </div>
                    </form>
                </details>

                {dentists.map((dentist) => (
                    <DentistRow key={dentist.id} dentist={dentist} />
                ))}
            </div>
        </AdminChrome>
    );
}
