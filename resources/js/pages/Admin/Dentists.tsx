import { Head, router, useForm, usePage } from '@inertiajs/react';

import AdminLayout from '../../layouts/AdminLayout';

interface DentistRow {
    id: number;
    name: string;
    credentials: string;
    bio: string;
    specialties: string[];
    active: boolean;
    sort_order: number;
}

function CreateDentistForm() {
    const form = useForm({
        name: '',
        credentials: '',
        bio: '',
        specialties: '',
        sort_order: '10',
    });

    const submit = (event: React.FormEvent) => {
        event.preventDefault();
        form.post('/admin/dentists', {
            preserveScroll: true,
            onSuccess: () => form.reset(),
        });
    };

    const fieldClass =
        'mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-teal-600 focus:ring-1 focus:ring-teal-600 focus:outline-none';

    return (
        <details className="rounded-2xl border border-zinc-200 bg-white">
            <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-teal-700">
                + Add a provider
            </summary>
            <form className="grid gap-4 border-t border-zinc-100 p-4 sm:grid-cols-2" onSubmit={submit}>
                <div>
                    <label htmlFor="dentist-name" className="block text-xs font-semibold text-zinc-600">
                        Name
                    </label>
                    <input
                        id="dentist-name"
                        value={form.data.name}
                        onChange={(event) => form.setData('name', event.target.value)}
                        className={fieldClass}
                        required
                    />
                    {form.errors.name && <p className="mt-1 text-xs text-red-600">{form.errors.name}</p>}
                </div>
                <div>
                    <label htmlFor="dentist-credentials" className="block text-xs font-semibold text-zinc-600">
                        Credentials (e.g. DDS, DMD)
                    </label>
                    <input
                        id="dentist-credentials"
                        value={form.data.credentials}
                        onChange={(event) => form.setData('credentials', event.target.value)}
                        className={fieldClass}
                        required
                    />
                </div>
                <div className="sm:col-span-2">
                    <label htmlFor="dentist-bio" className="block text-xs font-semibold text-zinc-600">
                        Bio
                    </label>
                    <textarea
                        id="dentist-bio"
                        rows={4}
                        value={form.data.bio}
                        onChange={(event) => form.setData('bio', event.target.value)}
                        className={fieldClass}
                        required
                    />
                    {form.errors.bio && <p className="mt-1 text-xs text-red-600">{form.errors.bio}</p>}
                </div>
                <div>
                    <label htmlFor="dentist-specialties" className="block text-xs font-semibold text-zinc-600">
                        Specialties (comma-separated, up to 6)
                    </label>
                    <input
                        id="dentist-specialties"
                        value={form.data.specialties}
                        onChange={(event) => form.setData('specialties', event.target.value)}
                        className={fieldClass}
                    />
                </div>
                <div>
                    <label htmlFor="dentist-order" className="block text-xs font-semibold text-zinc-600">
                        Display order
                    </label>
                    <input
                        id="dentist-order"
                        type="number"
                        min={0}
                        max={1000}
                        value={form.data.sort_order}
                        onChange={(event) => form.setData('sort_order', event.target.value)}
                        className={fieldClass}
                    />
                </div>
                <div className="sm:col-span-2">
                    <button
                        type="submit"
                        disabled={form.processing}
                        className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                    >
                        {form.processing ? 'Saving…' : 'Create provider'}
                    </button>
                </div>
            </form>
        </details>
    );
}

export default function Dentists({ dentists }: { dentists: DentistRow[] }) {
    const { clinic } = usePage().props as unknown as { clinic: { name: string } };

    const toggle = (dentist: DentistRow) =>
        router.post(`/admin/dentists/${dentist.id}/activation`, {}, { preserveScroll: true });

    const remove = (dentist: DentistRow) =>
        router.delete(`/admin/dentists/${dentist.id}`, {
            preserveScroll: true,
            onError: (errors) => window.alert(errors.message ?? 'This provider has appointments on record.'),
        });

    return (
        <AdminLayout title="Providers">
            <Head title={`Admin · Providers · ${clinic.name}`} />

            <div className="space-y-4">
                <CreateDentistForm />

                {dentists.map((dentist) => (
                    <div key={dentist.id} className="rounded-2xl border border-zinc-200 bg-white p-4">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <div>
                                <p className="font-semibold text-zinc-900">
                                    {dentist.name}
                                    {!dentist.active && (
                                        <span className="ml-2 rounded bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700">
                                            Inactive
                                        </span>
                                    )}
                                </p>
                                <p className="text-xs text-zinc-400">
                                    {dentist.credentials} · order {dentist.sort_order}
                                </p>
                            </div>
                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    onClick={() => toggle(dentist)}
                                    className={`rounded px-3 py-1.5 text-xs font-semibold ${
                                        dentist.active
                                            ? 'bg-zinc-200 text-zinc-700 hover:bg-zinc-300'
                                            : 'bg-teal-600 text-white hover:bg-teal-700'
                                    }`}
                                >
                                    {dentist.active ? 'Deactivate' : 'Activate'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => remove(dentist)}
                                    className="rounded bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                                >
                                    Delete
                                </button>
                            </div>
                        </div>
                        <p className="mt-2 text-sm text-zinc-600">{dentist.bio}</p>
                        <p className="mt-2 flex flex-wrap gap-1">
                            {dentist.specialties.map((specialty) => (
                                <span
                                    key={specialty}
                                    className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs text-zinc-600"
                                >
                                    {specialty}
                                </span>
                            ))}
                        </p>
                    </div>
                ))}
            </div>
        </AdminLayout>
    );
}
