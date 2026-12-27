import type { Metadata } from 'next';

import { addHolidayAction, deleteHolidayAction } from '@/app/admin/actions';
import { HourRow } from '@/components/admin-widgets';
import { AdminChrome, adminField } from '@/components/admin';
import { requireAdmin } from '@/lib/auth';
import { ensureReady, hours, query } from '@/lib/db';

export const metadata: Metadata = {
    title: 'Admin · Hours & holidays',
    robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

export default async function AdminHours() {
    const email = await requireAdmin();
    await ensureReady();

    const [hoursRows, holidayRows] = await Promise.all([
        hours(),
        query<{ id: number; date: string; label: string }>('SELECT id, date::text AS date, label FROM holiday_closures ORDER BY date'),
    ]);
    const hourIds = await query<{ id: number; weekday: number; opens_at_minutes: number; closes_at_minutes: number; closed: boolean }>(
        'SELECT id, weekday, opens_at_minutes, closes_at_minutes, closed FROM clinic_hours ORDER BY weekday',
    );

    return (
        <AdminChrome email={email} title="Hours & holidays">
            <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white">
                <table className="min-w-full divide-y divide-zinc-100 text-sm">
                    <thead className="bg-zinc-50 text-left text-xs font-semibold text-zinc-500">
                        <tr>
                            <th className="px-4 py-3">Day</th>
                            <th className="px-4 py-3">Opens</th>
                            <th className="px-4 py-3">Closes</th>
                            <th className="px-4 py-3">Closed</th>
                            <th className="px-4 py-3">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                        {hourIds.map((hour) => (
                            <HourRow key={hour.id} hour={hour} />
                        ))}
                    </tbody>
                </table>
            </div>

            <h2 className="mt-10 text-sm font-semibold text-zinc-700">Holiday closures</h2>
            <form
                className="mt-3 flex flex-wrap items-start gap-3"
                action={async (formData: FormData) => {
                    'use server';
                    await addHolidayAction(formData);
                }}
            >
                <div>
                    <label htmlFor="holiday-date" className="block text-xs font-semibold text-zinc-600">
                        Date
                    </label>
                    <input id="holiday-date" name="date" type="date" required className="rounded border border-zinc-300 px-2 py-1 text-sm" />
                </div>
                <div className="grow">
                    <label htmlFor="holiday-label" className="block text-xs font-semibold text-zinc-600">
                        Label
                    </label>
                    <input id="holiday-label" name="label" placeholder="Thanksgiving" required className={`${adminField} mt-0`} />
                </div>
                <button type="submit" className="rounded bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800">
                    Add closure
                </button>
            </form>

            <ul className="mt-4 space-y-2">
                {holidayRows.map((holiday) => (
                    <li key={holiday.id} className="flex items-center justify-between rounded-xl border border-zinc-200 bg-white px-4 py-2 text-sm">
                        <span>
                            <span className="font-semibold text-zinc-800">{holiday.label}</span> <span className="text-zinc-500">— {holiday.date}</span>
                        </span>
                        <form
                            action={async () => {
                                'use server';
                                await deleteHolidayAction(holiday.id);
                            }}
                        >
                            <button type="submit" className="rounded bg-red-50 px-2 py-1 text-xs font-semibold text-red-700 hover:bg-red-100">
                                Remove
                            </button>
                        </form>
                    </li>
                ))}
                {holidayRows.length === 0 && (
                    <li className="rounded-xl border border-dashed border-zinc-300 px-4 py-6 text-center text-sm text-zinc-400">
                        No holiday closures configured.
                    </li>
                )}
            </ul>
        </AdminChrome>
    );
}
