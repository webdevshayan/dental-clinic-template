'use client';

import { useState, useTransition } from 'react';

import {
    deleteDentistAction,
    editHoursAction,
    editServiceAction,
    moderateReviewAction,
    rescheduleAction,
    saveInquiryNoteAction,
    setInquiryStatusAction,
    setStatusAction,
    toggleDentistAction,
} from '@/app/admin/actions';
import { WEEKDAYS } from '@/lib/facts';

const STATUSES = ['confirmed', 'completed', 'no_show', 'cancelled'];

function clinicDay(date: Date): string {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

export function StatusButtons({ appointmentId, status }: { appointmentId: number; status: string }) {
    const [pending, startTransition] = useTransition();

    return (
        <div className="flex flex-wrap items-center gap-2">
            {STATUSES.map((candidate) => (
                <button
                    key={candidate}
                    type="button"
                    disabled={status === candidate || pending}
                    onClick={() => startTransition(() => setStatusAction(appointmentId, candidate))}
                    className={`rounded px-2 py-1 text-xs font-semibold capitalize disabled:cursor-default ${
                        status === candidate ? 'bg-zinc-900 text-white' : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 disabled:opacity-50'
                    }`}
                >
                    {candidate.replace('_', ' ')}
                </button>
            ))}
        </div>
    );
}

export function RescheduleForm({ appointmentId, serviceId }: { appointmentId: number; serviceId: number }) {
    const [day, setDay] = useState('');
    const [slots, setSlots] = useState<{ slot: string; time: string }[]>([]);
    const [slot, setSlot] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [pending, startTransition] = useTransition();

    const loadSlots = async (date: string) => {
        setLoading(true);
        setSlots([]);
        setSlot('');
        setError(null);

        try {
            const response = await fetch(`/api/services/${serviceId}/availability?date=${date}`, { headers: { Accept: 'application/json' } });
            const data = (await response.json()) as { slots?: { slot: string; time: string }[] };
            setSlots(data.slots ?? []);
        } catch {
            setError('Could not load availability.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <form
            className="mt-2 flex flex-wrap items-center gap-2"
            onSubmit={(event) => {
                event.preventDefault();

                if (!slot) {
                    return;
                }

                setError(null);
                startTransition(async () => {
                    const result = await rescheduleAction(appointmentId, slot);

                    if (result.error) {
                        setError(result.error);
                    }
                });
            }}
        >
            <input
                type="date"
                value={day}
                min={clinicDay(new Date())}
                onChange={(event) => {
                    setDay(event.target.value);
                    if (event.target.value) {
                        void loadSlots(event.target.value);
                    }
                }}
                aria-label="New date"
                className="rounded border border-zinc-300 px-2 py-1 text-xs"
            />
            <select
                value={slot}
                disabled={loading || slots.length === 0}
                onChange={(event) => setSlot(event.target.value)}
                aria-label="New time slot"
                className="rounded border border-zinc-300 px-2 py-1 text-xs disabled:opacity-50"
            >
                <option value="">{loading ? 'Loading…' : 'Pick a slot'}</option>
                {slots.map((option) => (
                    <option key={option.slot} value={option.slot}>
                        {option.time}
                    </option>
                ))}
            </select>
            <button
                type="submit"
                disabled={!slot || pending}
                className="rounded bg-teal-700 px-2 py-1 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
            >
                Move
            </button>
            {error && <span className="text-xs text-red-600">{error}</span>}
        </form>
    );
}

export function ServiceRow({
    service,
}: {
    service: { id: number; name: string; slug: string; category: string; price_cents: number; duration_minutes: number; answer_summary: string; active: boolean };
}) {
    const [price, setPrice] = useState(String(service.price_cents));
    const [duration, setDuration] = useState(String(service.duration_minutes));
    const [summary, setSummary] = useState(service.answer_summary);
    const [saved, setSaved] = useState(false);
    const [pending, startTransition] = useTransition();

    const patch = (fields: Parameters<typeof editServiceAction>[1]) => {
        setSaved(false);
        startTransition(async () => {
            await editServiceAction(service.id, fields);
            setSaved(true);
        });
    };

    return (
        <div className="rounded-2xl border border-zinc-200 bg-white p-4">
            <p className="font-semibold text-zinc-900">
                {service.name}
                {!service.active && <span className="ml-2 rounded bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700">Hidden from storefront</span>}
            </p>
            <p className="text-xs text-zinc-400">
                /{service.slug} · {service.category}
            </p>
            <div className="mt-3 flex flex-wrap items-end gap-3 border-t border-zinc-100 pt-3">
                <div>
                    <label htmlFor={`price-${service.id}`} className="block text-xs font-semibold text-zinc-600">
                        Price (cents)
                    </label>
                    <input id={`price-${service.id}`} type="number" min={0} value={price} onChange={(event) => setPrice(event.target.value)} className="w-32 rounded border border-zinc-300 px-2 py-1 text-sm" />
                </div>
                <div>
                    <label htmlFor={`duration-${service.id}`} className="block text-xs font-semibold text-zinc-600">
                        Duration (min)
                    </label>
                    <input id={`duration-${service.id}`} type="number" min={10} max={480} value={duration} onChange={(event) => setDuration(event.target.value)} className="w-28 rounded border border-zinc-300 px-2 py-1 text-sm" />
                </div>
                <div className="min-w-64 grow">
                    <label htmlFor={`summary-${service.id}`} className="block text-xs font-semibold text-zinc-600">
                        AI answer summary
                    </label>
                    <textarea id={`summary-${service.id}`} rows={2} maxLength={500} value={summary} onChange={(event) => setSummary(event.target.value)} className="w-full rounded border border-zinc-300 px-2 py-1 text-sm" />
                </div>
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => patch({ price_cents: Number(price), duration_minutes: Number(duration), answer_summary: summary })}
                        disabled={pending}
                        className="rounded bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                    >
                        Save
                    </button>
                    <button
                        type="button"
                        onClick={() => patch({ active: !service.active })}
                        disabled={pending}
                        className={`rounded px-3 py-1.5 text-xs font-semibold ${service.active ? 'bg-zinc-200 text-zinc-700 hover:bg-zinc-300' : 'bg-teal-600 text-white hover:bg-teal-700'}`}
                    >
                        {service.active ? 'Disable' : 'Enable'}
                    </button>
                    {saved && !pending && <span className="text-xs text-teal-700">Saved</span>}
                </div>
            </div>
        </div>
    );
}

export function DentistRow({ dentist }: { dentist: { id: number; name: string; credentials: string; bio: string; specialties: string[]; active: boolean } }) {
    const [error, setError] = useState<string | null>(null);
    const [pending, startTransition] = useTransition();

    return (
        <div className="rounded-2xl border border-zinc-200 bg-white p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                    <p className="font-semibold text-zinc-900">
                        {dentist.name}
                        {!dentist.active && <span className="ml-2 rounded bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700">Inactive</span>}
                    </p>
                    <p className="text-xs text-zinc-400">{dentist.credentials}</p>
                </div>
                <div className="flex gap-2">
                    <button
                        type="button"
                        disabled={pending}
                        onClick={() => startTransition(() => toggleDentistAction(dentist.id, !dentist.active))}
                        className={`rounded px-3 py-1.5 text-xs font-semibold ${dentist.active ? 'bg-zinc-200 text-zinc-700 hover:bg-zinc-300' : 'bg-teal-600 text-white hover:bg-teal-700'}`}
                    >
                        {dentist.active ? 'Deactivate' : 'Activate'}
                    </button>
                    <button
                        type="button"
                        disabled={pending}
                        onClick={() =>
                            startTransition(async () => {
                                const result = await deleteDentistAction(dentist.id);

                                setError(result.error ?? null);
                            })
                        }
                        className="rounded bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                    >
                        Delete
                    </button>
                </div>
            </div>
            <p className="mt-2 text-sm text-zinc-600">{dentist.bio}</p>
            {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
        </div>
    );
}

export function HourRow({ hour }: { hour: { id: number; weekday: number; opens_at_minutes: number; closes_at_minutes: number; closed: boolean } }) {
    const minutesToTime = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
    const timeToMinutes = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));

    const [opens, setOpens] = useState(minutesToTime(hour.opens_at_minutes));
    const [closes, setCloses] = useState(minutesToTime(hour.closes_at_minutes));
    const [closed, setClosed] = useState(hour.closed);
    const [saved, setSaved] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [pending, startTransition] = useTransition();

    return (
        <tr className="divide-x divide-zinc-100">
            <th scope="row" className="px-4 py-3 text-left text-sm font-semibold text-zinc-800">
                {WEEKDAYS[hour.weekday] ?? `Day ${hour.weekday}`}
            </th>
            <td className="px-4 py-3">
                <input type="time" value={opens} disabled={closed} onChange={(event) => setOpens(event.target.value)} className="rounded border border-zinc-300 px-2 py-1 text-sm disabled:opacity-40" aria-label={`${WEEKDAYS[hour.weekday]} opening time`} />
            </td>
            <td className="px-4 py-3">
                <input type="time" value={closes} disabled={closed} onChange={(event) => setCloses(event.target.value)} className="rounded border border-zinc-300 px-2 py-1 text-sm disabled:opacity-40" aria-label={`${WEEKDAYS[hour.weekday]} closing time`} />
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
                    disabled={pending}
                    onClick={() => {
                        setSaved(false);
                        setError(null);
                        startTransition(async () => {
                            const result = await editHoursAction(hour.id, {
                                opens_at_minutes: timeToMinutes(opens),
                                closes_at_minutes: timeToMinutes(closes),
                                closed,
                            });

                            if (result.error) {
                                setError(result.error);
                            } else {
                                setSaved(true);
                            }
                        });
                    }}
                    className="rounded bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                >
                    Save
                </button>
                {saved && !pending && <span className="ml-2 text-xs text-teal-700">Saved</span>}
                {error && <span className="ml-2 text-xs text-red-600">{error}</span>}
            </td>
        </tr>
    );
}

export function InquiryRow({
    inquiry,
}: {
    inquiry: { id: number; ref: string; name: string; email: string; phone: string; topic: string; message: string; status: string; admin_note: string; created_at: string };
}) {
    const [note, setNote] = useState(inquiry.admin_note);
    const [saved, setSaved] = useState(false);
    const [pending, startTransition] = useTransition();
    const emergency = inquiry.topic === 'emergency';

    return (
        <div className={`rounded-2xl border bg-white p-4 ${emergency ? 'border-red-300' : 'border-zinc-200'}`}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                    <p className="font-semibold text-zinc-900">
                        {emergency && <span className="mr-2 rounded bg-red-600 px-2 py-0.5 text-xs font-bold text-white">EMERGENCY</span>}
                        {inquiry.name}
                        <span className="ml-2 font-mono text-xs font-normal text-zinc-400">{inquiry.ref}</span>
                    </p>
                    <p className="text-xs text-zinc-500">
                        {inquiry.email}
                        {inquiry.phone ? ` · ${inquiry.phone}` : ''} · {inquiry.topic}
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    {(['new', 'contacted', 'resolved'] as const).map((candidate) => (
                        <button
                            key={candidate}
                            type="button"
                            disabled={inquiry.status === candidate || pending}
                            onClick={() => startTransition(() => setInquiryStatusAction(inquiry.id, candidate))}
                            className={`rounded-full px-3 py-1 text-xs font-semibold capitalize disabled:cursor-default ${
                                inquiry.status === candidate ? 'bg-zinc-900 text-white' : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 disabled:opacity-50'
                            }`}
                        >
                            {candidate}
                        </button>
                    ))}
                </div>
            </div>
            <p className="mt-2 whitespace-pre-line text-sm text-zinc-700">{inquiry.message}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
                <input
                    type="text"
                    value={note}
                    onChange={(event) => {
                        setNote(event.target.value);
                        setSaved(false);
                    }}
                    placeholder="Internal note (what you did, what you promised)…"
                    aria-label={`Internal note for inquiry ${inquiry.ref}`}
                    className="min-w-64 grow rounded border border-zinc-300 px-2 py-1 text-xs"
                />
                <button
                    type="button"
                    disabled={pending}
                    onClick={() =>
                        startTransition(async () => {
                            await saveInquiryNoteAction(inquiry.id, note);
                            setSaved(true);
                        })
                    }
                    className="rounded bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                >
                    Save note
                </button>
                {saved && !pending && <span className="text-xs text-teal-700">Saved</span>}
            </div>
        </div>
    );
}

export function ReviewRow({
    review,
}: {
    review: { id: number; rating: number; comment: string; status: string; patient_name: string; appointment_when: string; service_name: string | null };
}) {
    const [pending, startTransition] = useTransition();

    return (
        <div className="rounded-2xl border border-zinc-200 bg-white p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                    <p className="font-semibold text-zinc-900">
                        <span className="text-amber-500" aria-label={`${review.rating} out of 5 stars`}>
                            {'★'.repeat(review.rating)}
                            {'☆'.repeat(5 - review.rating)}
                        </span>{' '}
                        — {review.patient_name}
                    </p>
                    <p className="text-xs text-zinc-500">
                        {review.service_name ?? 'Visit'} · {review.appointment_when}
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    {(['pending', 'approved', 'rejected'] as const).map((candidate) => (
                        <button
                            key={candidate}
                            type="button"
                            disabled={review.status === candidate || pending}
                            onClick={() => startTransition(() => moderateReviewAction(review.id, candidate))}
                            className={`rounded-full px-3 py-1 text-xs font-semibold capitalize disabled:cursor-default ${
                                review.status === candidate ? 'bg-zinc-900 text-white' : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 disabled:opacity-50'
                            }`}
                        >
                            {candidate}
                        </button>
                    ))}
                </div>
            </div>
            {review.comment && <p className="mt-2 text-sm text-zinc-700">{review.comment}</p>}
        </div>
    );
}

export function DentistAssign({
    appointmentId,
    currentDentistId,
    dentists,
}: {
    appointmentId: number;
    currentDentistId: number | null;
    dentists: { id: number; name: string; active: boolean }[];
}) {
    const [value, setValue] = useState(currentDentistId ? String(currentDentistId) : '');
    const [feedback, setFeedback] = useState<string | null>(null);
    const [pending, startTransition] = useTransition();

    const assign = (raw: string) => {
        setValue(raw);
        setFeedback(null);
        startTransition(async () => {
            const { assignDentistAction } = await import('@/app/admin/actions');
            const result = await assignDentistAction(appointmentId, raw ? Number(raw) : null);

            setFeedback(result.error ?? 'Assigned');
        });
    };

    return (
        <label className="flex items-center gap-2 text-xs font-semibold text-zinc-600">
            Provider
            <select
                value={value}
                disabled={pending}
                onChange={(event) => assign(event.target.value)}
                aria-label={`Provider for appointment ${appointmentId}`}
                className="rounded border border-zinc-300 px-2 py-1 text-xs font-normal disabled:opacity-50"
            >
                <option value="">— unassigned —</option>
                {dentists.map((dentist) => (
                    <option key={dentist.id} value={dentist.id}>
                        {dentist.name}
                        {dentist.active ? '' : ' (inactive)'}
                    </option>
                ))}
            </select>
            {feedback && <span className={`font-normal ${feedback === 'Assigned' ? 'text-teal-700' : 'text-red-600'}`}>{feedback}</span>}
        </label>
    );
}
