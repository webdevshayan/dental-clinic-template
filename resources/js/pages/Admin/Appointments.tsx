import { Head, router, usePage } from '@inertiajs/react';
import { useState } from 'react';

import AdminLayout from '../../layouts/AdminLayout';
import { priceLabel } from '../../components/storefront';

interface AppointmentRow {
    id: number;
    patient_name: string;
    patient_phone: string;
    patient_email: string;
    patient_type: string;
    payment_option: string;
    insurance_carrier: string | null;
    insurance_member_id: string | null;
    notes: string | null;
    status: string;
    slot_start: string;
    service_id: number;
    service?: { name: string; duration_minutes: number } | null;
}

interface SlotView {
    slot: string;
    label: string;
    time: string;
}

interface OptionView {
    id: number;
    name: string;
}

interface Props {
    appointments: AppointmentRow[];
    service_options: OptionView[];
    dentist_options: OptionView[];
}

const STATUSES = ['confirmed', 'completed', 'no_show', 'cancelled'];

function clinicDay(iso: string, timezone: string): string {
    const parsed = new Date(iso.replace(/\[.*$/, ''));

    return Number.isNaN(parsed.getTime()) ? '' : parsed.toLocaleDateString('en-CA', { timeZone: timezone });
}

function local(iso: string, timezone: string): string {
    const parsed = new Date(iso.replace(/\[.*$/, ''));

    return Number.isNaN(parsed.getTime())
        ? iso
        : parsed.toLocaleString('en-US', {
              timeZone: timezone,
              weekday: 'short',
              month: 'short',
              day: 'numeric',
              hour: 'numeric',
              minute: '2-digit',
          });
}

function RescheduleForm({ appointment, timezone }: { appointment: AppointmentRow; timezone: string }) {
    const [day, setDay] = useState('');
    const [slots, setSlots] = useState<SlotView[]>([]);
    const [loading, setLoading] = useState(false);
    const [slot, setSlot] = useState('');
    const [moving, setMoving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const loadSlots = async (serviceId: number, date: string) => {
        setLoading(true);
        setSlots([]);
        setSlot('');
        setError(null);

        try {
            const response = await fetch(`/api/services/${serviceId}/availability?date=${date}`, {
                headers: { Accept: 'application/json' },
            });
            const data = (await response.json()) as { slots?: SlotView[] };
            setSlots(data.slots ?? []);
        } catch {
            setError('Could not load availability. Try again.');
        } finally {
            setLoading(false);
        }
    };

    const submit = (event: React.FormEvent) => {
        event.preventDefault();

        if (!slot) {
            return;
        }

        setError(null);
        setMoving(true);
        router.post(
            `/admin/appointments/${appointment.id}/reschedules`,
            { slot_start: slot },
            {
                preserveScroll: true,
                onSuccess: () => setSlot(''),
                onFinish: () => setMoving(false),
                onError: (errors) => setError(errors.slot_start ?? 'Could not reschedule that slot.'),
            },
        );
    };

    return (
        <form className="mt-2 flex flex-wrap items-center gap-2" onSubmit={submit}>
            <input
                type="date"
                value={day}
                min={clinicDay(new Date().toISOString(), timezone)}
                onChange={(event) => {
                    setDay(event.target.value);
                    if (event.target.value) {
                        void loadSlots(appointment.service_id, event.target.value);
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
                        {option.time} — {option.label}
                    </option>
                ))}
            </select>
            <button
                type="submit"
                disabled={!slot || moving}
                className="rounded bg-teal-700 px-2 py-1 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
            >
                Move
            </button>
            {error && <span className="text-xs text-red-600">{error}</span>}
        </form>
    );
}

export default function Appointments({ appointments }: Props) {
    const { clinic } = usePage().props as unknown as { clinic: { name: string; timezone: string } };

    return (
        <AdminLayout title="Appointments">
            <Head title={`Admin · Appointments · ${clinic.name}`} />

            <div className="space-y-4">
                {appointments.map((appointment) => (
                    <div key={appointment.id} className="rounded-2xl border border-zinc-200 bg-white p-4">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <div>
                                <p className="font-semibold text-zinc-900">
                                    {appointment.patient_name}{' '}
                                    <span className="text-xs font-normal capitalize text-zinc-400">
                                        ({appointment.patient_type.replace('_', ' ')})
                                    </span>
                                </p>
                                <p className="text-xs text-zinc-500">
                                    {appointment.patient_phone} · {appointment.patient_email}
                                </p>
                            </div>
                            <p className="text-sm text-zinc-700">{local(appointment.slot_start, clinic.timezone)}</p>
                        </div>

                        <p className="mt-2 text-sm text-zinc-700">
                            {appointment.service?.name ?? '—'}
                            {appointment.payment_option === 'insurance' && (
                                <span className="text-zinc-400">
                                    {' '}
                                    · insurance: {appointment.insurance_carrier ?? 'carrier to verify'}
                                    {appointment.insurance_member_id ? ` (#${appointment.insurance_member_id})` : ''}
                                </span>
                            )}
                            {appointment.notes && (
                                <span className="block text-xs text-zinc-500">{appointment.notes}</span>
                            )}
                        </p>

                        <div className="mt-3 flex flex-wrap items-center gap-2">
                            {STATUSES.map((status) => (
                                <button
                                    key={status}
                                    type="button"
                                    disabled={appointment.status === status}
                                    onClick={() =>
                                        router.post(
                                            `/admin/appointments/${appointment.id}/statuses`,
                                            { status },
                                            { preserveScroll: true },
                                        )
                                    }
                                    className={`rounded px-2 py-1 text-xs font-semibold capitalize disabled:cursor-default ${
                                        appointment.status === status
                                            ? 'bg-zinc-900 text-white'
                                            : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                                    }`}
                                >
                                    {status.replace('_', ' ')}
                                </button>
                            ))}
                            <span className="text-xs text-zinc-400">
                                {appointment.service?.duration_minutes
                                    ? `${appointment.service.duration_minutes} min`
                                    : ''}
                            </span>
                        </div>

                        <details className="mt-3">
                            <summary className="cursor-pointer text-xs font-semibold text-teal-700">Reschedule</summary>
                            <RescheduleForm appointment={appointment} timezone={clinic.timezone} />
                        </details>
                    </div>
                ))}

                {appointments.length === 0 && (
                    <p className="rounded-2xl border border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-400">
                        No appointments yet.
                    </p>
                )}
            </div>
        </AdminLayout>
    );
}
