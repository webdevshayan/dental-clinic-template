import { Head, router, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';

import AdminLayout from '../../layouts/AdminLayout';
import { durationLabel, priceLabel } from '../../components/storefront';

interface ServiceRow {
    id: number;
    slug: string;
    name: string;
    description: string;
    answer_summary: string;
    category: string;
    price_cents: number;
    duration_minutes: number;
    new_patient_only: boolean;
    active: boolean;
}

const CATEGORIES = ['routine', 'emergency', 'restorative', 'pediatric', 'cosmetic'];

function CreateServiceForm() {
    const form = useForm({
        name: '',
        slug: '',
        description: '',
        category: 'routine',
        price_cents: '',
        duration_minutes: '',
        answer_summary: '',
        new_patient_only: false,
    });

    const submit = (event: React.FormEvent) => {
        event.preventDefault();
        form.post('/admin/services', {
            preserveScroll: true,
            onSuccess: () =>
                form.setData({
                    name: '',
                    slug: '',
                    description: '',
                    category: 'routine',
                    price_cents: '',
                    duration_minutes: '',
                    answer_summary: '',
                    new_patient_only: false,
                }),
        });
    };

    const fieldClass =
        'mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-teal-600 focus:ring-1 focus:ring-teal-600 focus:outline-none';

    return (
        <details className="rounded-2xl border border-zinc-200 bg-white">
            <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-teal-700">+ Add a service</summary>
            <form className="grid gap-4 border-t border-zinc-100 p-4 sm:grid-cols-2" onSubmit={submit}>
                <div>
                    <label htmlFor="new-name" className="block text-xs font-semibold text-zinc-600">
                        Name
                    </label>
                    <input
                        id="new-name"
                        value={form.data.name}
                        onChange={(event) => form.setData('name', event.target.value)}
                        className={fieldClass}
                        required
                    />
                    {form.errors.name && <p className="mt-1 text-xs text-red-600">{form.errors.name}</p>}
                </div>
                <div>
                    <label htmlFor="new-slug" className="block text-xs font-semibold text-zinc-600">
                        URL slug
                    </label>
                    <input
                        id="new-slug"
                        value={form.data.slug}
                        onChange={(event) => form.setData('slug', event.target.value)}
                        className={fieldClass}
                        required
                    />
                    {form.errors.slug && <p className="mt-1 text-xs text-red-600">{form.errors.slug}</p>}
                </div>
                <div className="sm:col-span-2">
                    <label htmlFor="new-description" className="block text-xs font-semibold text-zinc-600">
                        Description
                    </label>
                    <textarea
                        id="new-description"
                        rows={3}
                        value={form.data.description}
                        onChange={(event) => form.setData('description', event.target.value)}
                        className={fieldClass}
                        required
                    />
                    {form.errors.description && <p className="mt-1 text-xs text-red-600">{form.errors.description}</p>}
                </div>
                <div>
                    <label htmlFor="new-category" className="block text-xs font-semibold text-zinc-600">
                        Category
                    </label>
                    <select
                        id="new-category"
                        value={form.data.category}
                        onChange={(event) => form.setData('category', event.target.value)}
                        className={fieldClass}
                    >
                        {CATEGORIES.map((category) => (
                            <option key={category} value={category}>
                                {category}
                            </option>
                        ))}
                    </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                    <div>
                        <label htmlFor="new-price" className="block text-xs font-semibold text-zinc-600">
                            Price (cents)
                        </label>
                        <input
                            id="new-price"
                            type="number"
                            min={0}
                            value={form.data.price_cents}
                            onChange={(event) => form.setData('price_cents', event.target.value)}
                            className={fieldClass}
                            required
                        />
                        {form.errors.price_cents && (
                            <p className="mt-1 text-xs text-red-600">{form.errors.price_cents}</p>
                        )}
                    </div>
                    <div>
                        <label htmlFor="new-duration" className="block text-xs font-semibold text-zinc-600">
                            Duration (min)
                        </label>
                        <input
                            id="new-duration"
                            type="number"
                            min={10}
                            max={480}
                            value={form.data.duration_minutes}
                            onChange={(event) => form.setData('duration_minutes', event.target.value)}
                            className={fieldClass}
                            required
                        />
                    </div>
                </div>
                <div className="sm:col-span-2">
                    <label htmlFor="new-answer" className="block text-xs font-semibold text-zinc-600">
                        AI answer summary (40–60 words, shown to search engines)
                    </label>
                    <textarea
                        id="new-answer"
                        rows={2}
                        maxLength={500}
                        value={form.data.answer_summary}
                        onChange={(event) => form.setData('answer_summary', event.target.value)}
                        className={fieldClass}
                    />
                    {form.errors.answer_summary && (
                        <p className="mt-1 text-xs text-red-600">{form.errors.answer_summary}</p>
                    )}
                </div>
                <label className="flex items-center gap-2 text-sm text-zinc-700">
                    <input
                        type="checkbox"
                        checked={form.data.new_patient_only}
                        onChange={(event) => form.setData('new_patient_only', event.target.checked)}
                    />
                    New patients only
                </label>
                <div className="sm:col-span-2">
                    <button
                        type="submit"
                        disabled={form.processing}
                        className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                    >
                        {form.processing ? 'Saving…' : 'Create service'}
                    </button>
                </div>
            </form>
        </details>
    );
}

function EditServiceForm({ service }: { service: ServiceRow }) {
    const [price, setPrice] = useState(String(service.price_cents));
    const [duration, setDuration] = useState(String(service.duration_minutes));
    const [summary, setSummary] = useState(service.answer_summary);

    const patch = (data: Parameters<typeof router.patch>[1]) => {
        router.patch(`/admin/services/${service.id}`, data, { preserveScroll: true });
    };

    return (
        <div className="mt-3 flex flex-wrap items-end gap-3 border-t border-zinc-100 pt-3">
            <div>
                <label htmlFor={`price-${service.id}`} className="block text-xs font-semibold text-zinc-600">
                    Price (cents)
                </label>
                <input
                    id={`price-${service.id}`}
                    type="number"
                    min={0}
                    value={price}
                    onChange={(event) => setPrice(event.target.value)}
                    className="w-32 rounded border border-zinc-300 px-2 py-1 text-sm"
                />
            </div>
            <div>
                <label htmlFor={`duration-${service.id}`} className="block text-xs font-semibold text-zinc-600">
                    Duration (min)
                </label>
                <input
                    id={`duration-${service.id}`}
                    type="number"
                    min={10}
                    max={480}
                    value={duration}
                    onChange={(event) => setDuration(event.target.value)}
                    className="w-28 rounded border border-zinc-300 px-2 py-1 text-sm"
                />
            </div>
            <div className="min-w-64 grow">
                <label htmlFor={`summary-${service.id}`} className="block text-xs font-semibold text-zinc-600">
                    AI answer summary
                </label>
                <textarea
                    id={`summary-${service.id}`}
                    rows={2}
                    maxLength={500}
                    value={summary}
                    onChange={(event) => setSummary(event.target.value)}
                    className="w-full rounded border border-zinc-300 px-2 py-1 text-sm"
                />
            </div>
            <div className="flex items-center gap-2">
                <button
                    type="button"
                    onClick={() =>
                        patch({
                            price_cents: Number(price),
                            duration_minutes: Number(duration),
                            answer_summary: summary,
                        })
                    }
                    className="rounded bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                >
                    Save
                </button>
                <button
                    type="button"
                    onClick={() => patch({ active: !service.active })}
                    className={`rounded px-3 py-1.5 text-xs font-semibold ${
                        service.active
                            ? 'bg-zinc-200 text-zinc-700 hover:bg-zinc-300'
                            : 'bg-teal-600 text-white hover:bg-teal-700'
                    }`}
                >
                    {service.active ? 'Disable' : 'Enable'}
                </button>
            </div>
        </div>
    );
}

export default function Services({ services }: { services: ServiceRow[] }) {
    const { clinic } = usePage().props as unknown as { clinic: { name: string } };

    return (
        <AdminLayout title="Services">
            <Head title={`Admin · Services · ${clinic.name}`} />

            <div className="space-y-4">
                <CreateServiceForm />

                {services.map((service) => (
                    <div key={service.id} className="rounded-2xl border border-zinc-200 bg-white p-4">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <div>
                                <p className="font-semibold text-zinc-900">
                                    {service.name}
                                    {!service.active && (
                                        <span className="ml-2 rounded bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700">
                                            Hidden from storefront
                                        </span>
                                    )}
                                </p>
                                <p className="text-xs text-zinc-400">
                                    /{service.slug} · {service.category} · {priceLabel(service.price_cents)} ·{' '}
                                    {durationLabel(service.duration_minutes)}
                                    {service.new_patient_only && ' · new patients only'}
                                </p>
                            </div>
                        </div>
                        <p className="mt-2 text-sm text-zinc-600">{service.description}</p>
                        <EditServiceForm service={service} />
                    </div>
                ))}
            </div>
        </AdminLayout>
    );
}
