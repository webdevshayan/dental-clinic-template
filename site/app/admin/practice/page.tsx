import type { Metadata } from 'next';

import { addHolidayAction, createDentistAction, deleteHolidayAction } from '@/app/admin/actions';
import { DentistRow, HourRow, ReviewRow } from '@/components/admin-widgets';
import { AdminChrome, adminField } from '@/components/admin';
import { requireAdmin } from '@/lib/auth';
import { allDentists, ensureReady, hours, query } from '@/lib/db';

export const metadata: Metadata = {
    title: 'Admin · Practice',
    robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

export default async function AdminPractice() {
    const admin = await requireAdmin();
    await ensureReady();

    const [dentists, hoursRows, holidayRows, reviewRows] = await Promise.all([
        allDentists(),
        hours(),
        query<{ id: number; date: string; label: string }>('SELECT id, date, label FROM holiday_closures ORDER BY date'),
        query<{ id: number; rating: number; comment: string; status: string; patient_name: string; slot_start: string; service_name: string | null }>(
            `SELECT r.id, r.rating, r.comment, r.status, p.name AS patient_name, a.slot_start, s.name AS service_name
             FROM reviews r
             JOIN patients p ON p.id = r.patient_id
             JOIN appointments a ON a.id = r.appointment_id
             JOIN services s ON s.id = a.service_id
             ORDER BY CASE r.status WHEN 'pending' THEN 0 ELSE 1 END, r.created_at DESC
             LIMIT 100`,
        ),
    ]);
    const hourIds = await query<{ id: number; weekday: number; opens_at_minutes: number; closes_at_minutes: number; closed: number }>(
        'SELECT id, weekday, opens_at_minutes, closes_at_minutes, closed FROM clinic_hours ORDER BY weekday',
    );

    return (
        <AdminChrome email={admin.email} title="Practice">
            <h2 className="text-sm font-semibold text-zinc-700">Providers</h2>
            <div className="mt-3 space-y-4">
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

            <h2 className="mt-10 text-sm font-semibold text-zinc-700">Weekly hours</h2>
            <div className="mt-3 overflow-x-auto rounded-2xl border border-zinc-200 bg-white">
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
                            <HourRow
                                key={hour.id}
                                hour={{
                                    id: hour.id,
                                    weekday: hour.weekday,
                                    opens_at_minutes: hour.opens_at_minutes,
                                    closes_at_minutes: hour.closes_at_minutes,
                                    closed: hour.closed === 1,
                                }}
                            />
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

            <h2 className="mt-10 text-sm font-semibold text-zinc-700">Patient reviews</h2>
            <p className="mt-1 text-xs text-zinc-500">Approved reviews appear on the public home page.</p>
            <div className="mt-3 space-y-4">
                {reviewRows.map((review) => (
                    <ReviewRow
                        key={review.id}
                        review={{
                            id: review.id,
                            rating: review.rating,
                            comment: review.comment,
                            status: review.status,
                            patient_name: review.patient_name,
                            appointment_when: new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric', year: 'numeric' }).format(
                                new Date(review.slot_start),
                            ),
                            service_name: review.service_name,
                        }}
                    />
                ))}
                {reviewRows.length === 0 && (
                    <p className="rounded-2xl border border-dashed border-zinc-300 bg-white p-8 text-center text-sm text-zinc-400">
                        No reviews yet — patients can review completed visits in the portal.
                    </p>
                )}
            </div>
        </AdminChrome>
    );
}
