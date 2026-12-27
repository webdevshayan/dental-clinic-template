import { Head, router, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';

import AdminLayout from '../../layouts/AdminLayout';
import { WEEKDAYS } from '../../components/storefront';

interface HourRow {
    id: number;
    weekday: number;
    opens_at_minutes: number;
    closes_at_minutes: number;
    closed: boolean;
}

interface HolidayRow {
    id: number;
    date: string;
    label: string;
}

function minutesToTime(minutes: number): string {
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;

    return `${String(hours).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

function timeToMinutes(value: string): number {
    const [hours, rest] = value.split(':').map(Number);

    return (hours || 0) * 60 + (rest || 0);
}

function HourEditor({ hour }: { hour: HourRow }) {
    const [opens, setOpens] = useState(minutesToTime(hour.opens_at_minutes));
    const [closes, setCloses] = useState(minutesToTime(hour.closes_at_minutes));
    const [closed, setClosed] = useState(hour.closed);
    const [saved, setSaved] = useState(false);

    const save = () => {
        setSaved(false);
        router.patch(
            `/admin/hours/${hour.id}`,
            {
                opens_at_minutes: timeToMinutes(opens),
                closes_at_minutes: timeToMinutes(closes),
                closed,
            },
            { preserveScroll: true, onSuccess: () => setSaved(true) },
        );
    };

    return (
        <tr className="divide-x divide-zinc-100">
            <th scope="row" className="px-4 py-3 text-left text-sm font-semibold text-zinc-800">
                {WEEKDAYS[hour.weekday] ?? `Day ${hour.weekday}`}
            </th>
            <td className="px-4 py-3">
                <input
                    type="time"
                    value={opens}
                    disabled={closed}
                    onChange={(event) => setOpens(event.target.value)}
                    className="rounded border border-zinc-300 px-2 py-1 text-sm disabled:opacity-40"
                    aria-label={`${WEEKDAYS[hour.weekday]} opening time`}
                />
            </td>
            <td className="px-4 py-3">
                <input
                    type="time"
                    value={closes}
                    disabled={closed}
                    onChange={(event) => setCloses(event.target.value)}
                    className="rounded border border-zinc-300 px-2 py-1 text-sm disabled:opacity-40"
                    aria-label={`${WEEKDAYS[hour.weekday]} closing time`}
                />
            </td>
            <td className="px-4 py-3">
                <label className="flex items-center gap-2 text-sm text-zinc-700">
                    <input type="checkbox" checked={closed} onChange={(event) => setClosed(event.target.checked)} />
                    Closed
                </label>
            </td>
            <td className="px-4 py-3">
                <button
                    type="button"
                    onClick={save}
                    className="rounded bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                >
                    Save
                </button>
                {saved && <span className="ml-2 text-xs text-teal-700">Saved</span>}
            </td>
        </tr>
    );
}

export default function Hours({ hours, holidays }: { hours: HourRow[]; holidays: HolidayRow[] }) {
    const { clinic } = usePage().props as unknown as { clinic: { name: string } };

    const form = useForm({ date: '', label: '' });

    const addHoliday = (event: React.FormEvent) => {
        event.preventDefault();
        form.post('/admin/holidays', {
            preserveScroll: true,
            onSuccess: () => form.reset(),
        });
    };

    const removeHoliday = (holiday: HolidayRow) =>
        router.delete(`/admin/holidays/${holiday.id}`, { preserveScroll: true });

    return (
        <AdminLayout title="Hours & holidays">
            <Head title={`Admin · Hours · ${clinic.name}`} />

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
                        {hours.map((hour) => (
                            <HourEditor key={hour.id} hour={hour} />
                        ))}
                    </tbody>
                </table>
            </div>

            <h2 className="mt-10 text-sm font-semibold text-zinc-700">Holiday closures</h2>
            <form className="mt-3 flex flex-wrap items-start gap-3" onSubmit={addHoliday}>
                <div>
                    <label htmlFor="holiday-date" className="block text-xs font-semibold text-zinc-600">
                        Date
                    </label>
                    <input
                        id="holiday-date"
                        type="date"
                        value={form.data.date}
                        onChange={(event) => form.setData('date', event.target.value)}
                        className="rounded border border-zinc-300 px-2 py-1 text-sm"
                        required
                    />
                    {form.errors.date && <p className="mt-1 text-xs text-red-600">{form.errors.date}</p>}
                </div>
                <div className="grow">
                    <label htmlFor="holiday-label" className="block text-xs font-semibold text-zinc-600">
                        Label
                    </label>
                    <input
                        id="holiday-label"
                        value={form.data.label}
                        onChange={(event) => form.setData('label', event.target.value)}
                        placeholder="Thanksgiving"
                        className="w-full rounded border border-zinc-300 px-2 py-1 text-sm"
                        required
                    />
                    {form.errors.label && <p className="mt-1 text-xs text-red-600">{form.errors.label}</p>}
                </div>
                <button
                    type="submit"
                    disabled={form.processing}
                    className="rounded bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                >
                    Add closure
                </button>
            </form>

            <ul className="mt-4 space-y-2">
                {holidays.map((holiday) => (
                    <li
                        key={holiday.id}
                        className="flex items-center justify-between rounded-xl border border-zinc-200 bg-white px-4 py-2 text-sm"
                    >
                        <span>
                            <span className="font-semibold text-zinc-800">{holiday.label}</span>{' '}
                            <span className="text-zinc-500">— {holiday.date}</span>
                        </span>
                        <button
                            type="button"
                            onClick={() => removeHoliday(holiday)}
                            className="rounded bg-red-50 px-2 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
                        >
                            Remove
                        </button>
                    </li>
                ))}
                {holidays.length === 0 && (
                    <li className="rounded-xl border border-dashed border-zinc-300 px-4 py-6 text-center text-sm text-zinc-400">
                        No holiday closures configured.
                    </li>
                )}
            </ul>
        </AdminLayout>
    );
}
