'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

import { track } from '@/lib/analytics';
import { priceLabel } from '@/lib/facts';

interface ServiceOption {
    id: number;
    slug: string;
    name: string;
    price_cents: number;
    duration_minutes: number;
    new_patient_only: boolean;
}

interface SlotView {
    slot: string;
    label: string;
    time: string;
    dentist_id: number;
}

interface DentistOption {
    id: number;
    name: string;
}

const STEPS = ['Service', 'Date & time', 'Your details'] as const;

export default function BookFunnel({ services, dentists, days, preselected }: { services: ServiceOption[]; dentists: DentistOption[]; days: string[]; preselected: string | null }) {
    const router = useRouter();
    const [step, setStep] = useState(1);
    const [serviceId, setServiceId] = useState<number | null>(services.find((service) => service.slug === preselected)?.id ?? null);
    const [patientType, setPatientType] = useState<'new' | 'returning'>('new');
    const [dentistId, setDentistId] = useState<number | null>(null);
    const [day, setDay] = useState<string | null>(null);
    const [slots, setSlots] = useState<SlotView[]>([]);
    const [loadingSlots, setLoadingSlots] = useState(false);
    const [slot, setSlot] = useState<SlotView | null>(null);
    const [form, setForm] = useState({
        patient_name: '',
        patient_phone: '',
        patient_email: '',
        payment_option: 'insurance' as 'insurance' | 'self_pay',
        insurance_carrier: '',
        insurance_member_id: '',
        notes: '',
    });
    const [error, setError] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);

    const selected = services.find((service) => service.id === serviceId) ?? null;

    const loadSlots = useCallback(async (id: number, date: string, providerId: number | null) => {
        setLoadingSlots(true);
        setSlot(null);

        try {
            const response = await fetch(`/api/services/${id}/availability?date=${date}${providerId ? `&dentist_id=${providerId}` : ''}`, { headers: { Accept: 'application/json' } });
            const data = (await response.json()) as { slots?: SlotView[]; error?: string };
            setSlots(data.slots ?? []);
        } catch {
            setSlots([]);
        } finally {
            setLoadingSlots(false);
        }
    }, []);

    useEffect(() => {
        if (step === 2 && serviceId && day) {
            void loadSlots(serviceId, day, dentistId);
        }
    }, [step, serviceId, day, dentistId, loadSlots]);

    const formatDay = (value: string) => new Date(`${value}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

    const submit = async (event: React.FormEvent) => {
        event.preventDefault();

        if (!serviceId || !slot) {
            return;
        }

        setSubmitting(true);
        setError(null);
        track('form_submit', { form: 'booking' });

        try {
            const response = await fetch('/api/bookings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    service_id: serviceId,
                    dentist_id: dentistId,
                    slot_start: slot.slot,
                    patient_name: form.patient_name,
                    patient_phone: form.patient_phone,
                    patient_email: form.patient_email,
                    patient_type: patientType,
                    payment_option: form.payment_option,
                    insurance_carrier: form.payment_option === 'insurance' ? form.insurance_carrier || null : null,
                    insurance_member_id: form.payment_option === 'insurance' ? form.insurance_member_id || null : null,
                    notes: form.notes || null,
                }),
            });
            const data = (await response.json()) as { id?: number; confirmation_code?: string; error?: string; errors?: Record<string, string> };

            if (response.ok && data.id) {
                track('booking_conversion', { service_id: serviceId, value: selected?.price_cents ?? 0 });
                router.push(`/bookings/${data.id}/confirmation?code=${data.confirmation_code ?? ''}`);
            } else {
                setError(data.error ?? Object.values(data.errors ?? {})[0] ?? 'Booking failed. Please check your details.');
            }
        } catch {
            setError('Network error. Please try again.');
        } finally {
            setSubmitting(false);
        }
    };

    const fieldClass = 'mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-teal-600 focus:ring-1 focus:ring-teal-600 focus:outline-none';

    return (
        <div>
            <ol className="flex items-center gap-2 text-xs font-semibold">
                {STEPS.map((label, index) => (
                    <li key={label} className="flex items-center gap-2">
                        <span
                            className={`flex h-6 w-6 items-center justify-center rounded-full ${
                                step > index + 1 ? 'bg-teal-600 text-white' : step === index + 1 ? 'bg-teal-700 text-white' : 'bg-zinc-200 text-zinc-500'
                            }`}
                        >
                            {index + 1}
                        </span>
                        <span className={step === index + 1 ? 'text-teal-800' : 'text-zinc-400'}>{label}</span>
                        {index < STEPS.length - 1 && <span aria-hidden className="mx-1 text-zinc-300">—</span>}
                    </li>
                ))}
            </ol>

            {step === 1 && (
                <section className="mt-6">
                    <h2 className="text-lg font-bold text-zinc-900">What do you need?</h2>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                        {services.map((service) => (
                            <button
                                key={service.id}
                                type="button"
                                onClick={() => {
                                    setServiceId(service.id);
                                    track('booking_step_start', { step: 'service', service_id: service.id });
                                    setStep(2);
                                }}
                                className={`rounded-2xl border p-4 text-left transition ${
                                    serviceId === service.id ? 'border-teal-600 bg-teal-50' : 'border-zinc-200 bg-white hover:border-teal-300'
                                }`}
                            >
                                <p className="text-sm font-semibold text-zinc-900">{service.name}</p>
                                <p className="mt-1 text-sm text-teal-800">
                                    {priceLabel(service.price_cents)} · {service.duration_minutes} min
                                    {service.new_patient_only && <span className="ml-2 text-xs font-normal text-zinc-500">new patients only</span>}
                                </p>
                            </button>
                        ))}
                    </div>
                    <fieldset className="mt-6">
                        <legend className="text-sm font-semibold text-zinc-800">Have you been to our office before?</legend>
                        <div className="mt-2 flex gap-3">
                            {(
                                [
                                    ['new', 'I am a new patient'],
                                    ['returning', 'I am returning'],
                                ] as const
                            ).map(([value, label]) => (
                                <label key={value} className="flex items-center gap-2 text-sm text-zinc-700">
                                    <input type="radio" name="patient_type" checked={patientType === value} onChange={() => setPatientType(value)} />
                                    {label}
                                </label>
                            ))}
                        </div>
                    </fieldset>
                    <fieldset className="mt-6">
                        <legend className="text-sm font-semibold text-zinc-800">Preferred provider</legend>
                        <div className="mt-2 flex flex-wrap gap-2">
                            <button
                                type="button"
                                onClick={() => setDentistId(null)}
                                className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
                                    dentistId === null ? 'border-teal-600 bg-teal-50 text-teal-900' : 'border-zinc-200 bg-white text-zinc-700 hover:border-teal-300'
                                }`}
                            >
                                Any available
                            </button>
                            {dentists.map((dentist) => (
                                <button
                                    key={dentist.id}
                                    type="button"
                                    onClick={() => setDentistId(dentist.id)}
                                    className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
                                        dentistId === dentist.id ? 'border-teal-600 bg-teal-50 text-teal-900' : 'border-zinc-200 bg-white text-zinc-700 hover:border-teal-300'
                                    }`}
                                >
                                    {dentist.name}
                                </button>
                            ))}
                        </div>
                    </fieldset>
                </section>
            )}

            {step === 2 && (
                <section className="mt-6">
                    <h2 className="text-lg font-bold text-zinc-900">Pick a date & time</h2>
                    <div className="mt-3 flex flex-wrap gap-2">
                        {days.map((value) => (
                            <button
                                key={value}
                                type="button"
                                onClick={() => {
                                    setDay(value);
                                    track('booking_step_start', { step: 'slots', day: value });
                                }}
                                className={`rounded-xl border px-3 py-2 text-sm font-medium transition ${
                                    day === value ? 'border-teal-600 bg-teal-50 text-teal-900' : 'border-zinc-200 bg-white text-zinc-700 hover:border-teal-300'
                                }`}
                            >
                                {formatDay(value)}
                            </button>
                        ))}
                    </div>

                    <div className="mt-6 min-h-24">
                        {loadingSlots && <p className="text-sm text-zinc-500">Loading open slots…</p>}
                        {!loadingSlots && day && slots.length === 0 && (
                            <p className="text-sm text-zinc-500">No open slots that day — try another date.</p>
                        )}
                        <div className="flex flex-wrap gap-2">
                            {slots.map((option) => (
                                <button
                                    key={option.slot}
                                    type="button"
                                    onClick={() => {
                                        setSlot(option);
                                        setStep(3);
                                    }}
                                    className={`rounded-full border px-3.5 py-2 text-sm font-medium transition ${
                                        slot?.slot === option.slot ? 'border-teal-600 bg-teal-50 text-teal-900' : 'border-zinc-200 bg-white text-zinc-700 hover:border-teal-400'
                                    }`}
                                >
                                    {option.time}
                                </button>
                            ))}
                        </div>
                    </div>

                    <button type="button" onClick={() => setStep(1)} className="mt-6 text-sm font-semibold text-teal-800 hover:underline">
                        ← Change service
                    </button>
                </section>
            )}

            {step === 3 && selected && slot && (
                <form className="mt-6" onSubmit={submit}>
                    <h2 className="text-lg font-bold text-zinc-900">Your details</h2>
                    <p className="mt-1 rounded-xl bg-teal-50 px-4 py-3 text-sm text-teal-900">
                        {selected.name} — {slot.label} at {slot.time} · with{' '}
                        {dentistId ? (dentists.find((dentist) => dentist.id === dentistId)?.name ?? 'your chosen provider') : 'first available provider'} ·{' '}
                        {priceLabel(selected.price_cents)} self-pay
                    </p>

                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                        <div>
                            <label htmlFor="patient_name" className="block text-sm font-medium text-zinc-700">
                                Full name
                            </label>
                            <input
                                id="patient_name"
                                required
                                maxLength={255}
                                value={form.patient_name}
                                onChange={(event) => setForm({ ...form, patient_name: event.target.value })}
                                className={fieldClass}
                            />
                        </div>
                        <div>
                            <label htmlFor="patient_phone" className="block text-sm font-medium text-zinc-700">
                                Phone
                            </label>
                            <input
                                id="patient_phone"
                                type="tel"
                                required
                                placeholder="(512) 555-0123"
                                value={form.patient_phone}
                                onChange={(event) => setForm({ ...form, patient_phone: event.target.value })}
                                className={fieldClass}
                            />
                        </div>
                        <div className="sm:col-span-2">
                            <label htmlFor="patient_email" className="block text-sm font-medium text-zinc-700">
                                Email
                            </label>
                            <input
                                id="patient_email"
                                type="email"
                                required
                                value={form.patient_email}
                                onChange={(event) => setForm({ ...form, patient_email: event.target.value })}
                                className={fieldClass}
                            />
                        </div>
                        <fieldset className="sm:col-span-2">
                            <legend className="text-sm font-semibold text-zinc-800">How are you paying?</legend>
                            <div className="mt-2 flex gap-4">
                                <label className="flex items-center gap-2 text-sm text-zinc-700">
                                    <input type="radio" name="payment" checked={form.payment_option === 'insurance'} onChange={() => setForm({ ...form, payment_option: 'insurance' })} />
                                    Insurance
                                </label>
                                <label className="flex items-center gap-2 text-sm text-zinc-700">
                                    <input type="radio" name="payment" checked={form.payment_option === 'self_pay'} onChange={() => setForm({ ...form, payment_option: 'self_pay' })} />
                                    Self-pay
                                </label>
                            </div>
                        </fieldset>
                        {form.payment_option === 'insurance' && (
                            <>
                                <div>
                                    <label htmlFor="insurance_carrier" className="block text-sm font-medium text-zinc-700">
                                        Insurance carrier
                                    </label>
                                    <input
                                        id="insurance_carrier"
                                        value={form.insurance_carrier}
                                        onChange={(event) => setForm({ ...form, insurance_carrier: event.target.value })}
                                        className={fieldClass}
                                    />
                                </div>
                                <div>
                                    <label htmlFor="insurance_member_id" className="block text-sm font-medium text-zinc-700">
                                        Member ID (optional)
                                    </label>
                                    <input
                                        id="insurance_member_id"
                                        value={form.insurance_member_id}
                                        onChange={(event) => setForm({ ...form, insurance_member_id: event.target.value })}
                                        className={fieldClass}
                                    />
                                </div>
                            </>
                        )}
                        <div className="sm:col-span-2">
                            <label htmlFor="notes" className="block text-sm font-medium text-zinc-700">
                                Anything we should know? (optional)
                            </label>
                            <textarea
                                id="notes"
                                rows={3}
                                maxLength={1000}
                                value={form.notes}
                                onChange={(event) => setForm({ ...form, notes: event.target.value })}
                                className={fieldClass}
                            />
                        </div>
                    </div>

                    {error && (
                        <p className="mt-4 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700" role="alert">
                            {error}
                        </p>
                    )}

                    <div className="mt-6 flex items-center gap-3">
                        <button
                            type="submit"
                            disabled={submitting}
                            className="rounded-full bg-teal-700 px-6 py-3 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                        >
                            {submitting ? 'Booking…' : 'Confirm booking'}
                        </button>
                        <button type="button" onClick={() => setStep(2)} className="text-sm font-semibold text-teal-800 hover:underline">
                            ← Change time
                        </button>
                    </div>
                </form>
            )}
        </div>
    );
}
