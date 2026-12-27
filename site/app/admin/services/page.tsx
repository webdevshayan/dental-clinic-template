import type { Metadata } from 'next';

import { createServiceAction } from '@/app/admin/actions';
import { ServiceRow } from '@/components/admin-widgets';
import { AdminChrome, adminField } from '@/components/admin';
import { requireAdmin } from '@/lib/auth';
import { ensureReady, query, type ServiceRow as ServiceRecord } from '@/lib/db';
import { CATEGORIES, CATEGORY_LABELS } from '@/lib/facts';

export const metadata: Metadata = {
    title: 'Admin · Services',
    robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

export default async function AdminServices() {
    const email = await requireAdmin();
    await ensureReady();

    const services = await query<ServiceRecord & { active: boolean }>('SELECT * FROM services ORDER BY sort_order');

    return (
        <AdminChrome email={email} title="Services">
            <div className="space-y-4">
                <details className="rounded-2xl border border-zinc-200 bg-white">
                    <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-teal-700">+ Add a service</summary>
                    <form
                        className="grid gap-4 border-t border-zinc-100 p-4 sm:grid-cols-2"
                        action={async (formData: FormData) => {
                            'use server';
                            await createServiceAction(formData);
                        }}
                    >
                        <div>
                            <label htmlFor="new-name" className="block text-xs font-semibold text-zinc-600">
                                Name
                            </label>
                            <input id="new-name" name="name" required className={adminField} />
                        </div>
                        <div>
                            <label htmlFor="new-slug" className="block text-xs font-semibold text-zinc-600">
                                URL slug
                            </label>
                            <input id="new-slug" name="slug" required className={adminField} />
                        </div>
                        <div className="sm:col-span-2">
                            <label htmlFor="new-description" className="block text-xs font-semibold text-zinc-600">
                                Description
                            </label>
                            <textarea id="new-description" name="description" rows={3} required className={adminField} />
                        </div>
                        <div>
                            <label htmlFor="new-category" className="block text-xs font-semibold text-zinc-600">
                                Category
                            </label>
                            <select id="new-category" name="category" className={adminField}>
                                {CATEGORIES.map((category) => (
                                    <option key={category} value={category}>
                                        {CATEGORY_LABELS[category] ?? category}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label htmlFor="new-price" className="block text-xs font-semibold text-zinc-600">
                                    Price (cents)
                                </label>
                                <input id="new-price" name="price_cents" type="number" min={0} required className={adminField} />
                            </div>
                            <div>
                                <label htmlFor="new-duration" className="block text-xs font-semibold text-zinc-600">
                                    Duration (min)
                                </label>
                                <input id="new-duration" name="duration_minutes" type="number" min={10} max={480} required className={adminField} />
                            </div>
                        </div>
                        <div className="sm:col-span-2">
                            <label htmlFor="new-answer" className="block text-xs font-semibold text-zinc-600">
                                AI answer summary (40–60 words, shown to search engines)
                            </label>
                            <textarea id="new-answer" name="answer_summary" rows={2} maxLength={500} className={adminField} />
                        </div>
                        <label className="flex items-center gap-2 text-sm text-zinc-700">
                            <input type="checkbox" name="new_patient_only" />
                            New patients only
                        </label>
                        <div className="sm:col-span-2">
                            <button type="submit" className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800">
                                Create service
                            </button>
                        </div>
                    </form>
                </details>

                {services.map((service) => (
                    <ServiceRow
                        key={service.id}
                        service={{
                            id: service.id,
                            name: service.name,
                            slug: service.slug,
                            category: service.category,
                            price_cents: Number(service.price_cents),
                            duration_minutes: service.duration_minutes,
                            answer_summary: service.answer_summary,
                            active: service.active,
                        }}
                    />
                ))}
            </div>
        </AdminChrome>
    );
}
