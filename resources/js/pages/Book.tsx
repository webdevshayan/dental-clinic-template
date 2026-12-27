import { Head, useForm } from '@inertiajs/react';
import { useCallback, useEffect, useState } from 'react';

import ClinicLayout, { useShared } from '../layouts/ClinicLayout';
import { Breadcrumbs, type ServiceView } from '../components/storefront';
import { track } from '../lib/analytics';

interface SlotView {
    slot: string;
    label: string;
    time: string;
}

interface Props {
    services: ServiceView[];
    days: string[];
}

const STEPS = ['Service', 'Date & time', 'Your details'];

function formatDay(day: string): string {
    return new Date(`${day}T12:00:00`).toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
    });
}

export default function Book({ services, days }: Props) {
    const { clinic } = useShared();

    const params = typeof window === 'undefined' ? new URLSearchParams() : new URLSearchParams(window.location.search);
    const preselected = params.get('service');

    const [step, setStep] = useState(1);
    const [serviceId, setServiceId] = useState<number | null>(() => {
        const found = services.find((service) => service.slug === preselected);

        return found ? found.id : null;
    });
    const [patientType, setPatientType] = useState<'new' | 'returning'>('new');
    const [day, setDay] = useState<string | null>(null);
    const [slots, setSlots] = useState<SlotView[]>([]);
    const [loadingSlots, setLoadingSlots] = useState(false);
    const [slot, setSlot] = useState<SlotView | null>(null);

    const selectedService = services.find((service) => service.id === serviceId) ?? null;

    const loadSlots = useCallback(async (serviceId: number, day: string) => {
        setLoadingSlots(true);
        setSlot(null);
        track('booking_step_start', { step: 'slots', service_id: serviceId, day });

        try {
            const response = await fetch(`/api/services/${serviceId}/availability?date=${day}`, {
                headers: { Accept: 'application/json' },
            });
            const data = (await response.json()) as { slots: SlotView[] };
            setSlots(data.slots);
        } catch {
            setSlots([]);
        } finally {
            setLoadingSlots(false);
        }
    }, []);

    useEffect(() => {
        if (step === 2 && serviceId && day) {
            void loadSlots(serviceId, day);
        }
    }, [step, serviceId, day, loadSlots]);

    const form = useForm({
        service_id: serviceId ?? 0,
        slot_start: '',
        patient_name: '',
        patient_phone: '',
        patient_email: '',
        patient_type: patientType,
        payment_option: 'self_pay',
        insurance_carrier: '',
        insurance_member_id: '',
        notes: '',
    });

    useEffect(() => {
        form.setData('patient_type', patientType);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [patientType]);

    const goToStep = (next: number) => {
        setStep(next);
        track('booking_step_complete', { step: next - 1 });
    };

    const pickService = (service: ServiceView) => {
        setServiceId(service.id);
        track('booking_step_start', { step: 'service', service_id: service.id });
        goToStep(2);
    };

    const submit = (event: React.FormEvent) => {
        event.preventDefault();

        if (!slot || !serviceId) {
            return;
        }

        track('form_start', { form: 'booking' });

        form.setData('slot_start', slot.slot);
        form.post('/bookings', {
            onSuccess: () => track('booking_conversion', { service_id: serviceId }),
            onFinish: () => track('form_submit', { form: 'booking' }),
        });
    };

    return (
        <ClinicLayout>
            <Head title="Book an Appointment Online" />

            <div className="mx-auto max-w-3xl px-4 py-10">
                <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Book' }]} />

                <h1 className="mt-4 text-3xl font-bold tracking-tight text-zinc-900">Book your visit</h1>
                <p className="mt-2 text-sm text-zinc-600">
                    Three steps, about two minutes. What you see as &ldquo;available&rdquo; is what is actually free
                    right now.
                </p>

                {/* Progress */}
                <ol className="mt-8 flex items-center gap-2" aria-label="Booking progress">
                    {STEPS.map((label, index) => {
                        const number = index + 1;
                        const state = number < step ? 'done' : number === step ? 'current' : 'todo';

                        return (
                            <li key={label} className="flex flex-1 items-center gap-2">
                                <span
                                    aria-current={state === 'current' ? 'step' : undefined}
                                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                                        state === 'done'
                                            ? 'bg-teal-600 text-white'
                                            : state === 'current'
                                              ? 'bg-teal-100 text-teal-800 ring-2 ring-teal-600'
                                              : 'bg-zinc-100 text-zinc-500'
                                    }`}
                                >
                                    {state === 'done' ? '✓' : number}
                                </span>
                                <span
                                    className={`text-xs font-medium ${
                                        state === 'todo' ? 'text-zinc-400' : 'text-zinc-700'
                                    }`}
                                >
                                    {label}
                                </span>
                                {number < STEPS.length ? (
                                    <span aria-hidden className="h-px flex-1 bg-zinc-200" />
                                ) : null}
                            </li>
                        );
                    })}
                </ol>

                {step === 1 ? (
                    <section className="mt-8">
                        <h2 className="text-lg font-semibold text-zinc-900">1. What do you need?</h2>

                        <fieldset className="mt-4">
                            <legend className="text-sm font-medium text-zinc-700">
                                Are you a new or returning patient?
                            </legend>
                            <div className="mt-2 flex gap-2">
                                {(['new', 'returning'] as const).map((option) => (
                                    <button
                                        key={option}
                                        type="button"
                                        onClick={() => setPatientType(option)}
                                        aria-pressed={patientType === option}
                                        className={`rounded-lg border px-4 py-2 text-sm font-semibold capitalize transition ${
                                            patientType === option
                                                ? 'border-teal-600 bg-teal-50 text-teal-800'
                                                : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50'
                                        }`}
                                    >
                                        {option} patient
                                    </button>
                                ))}
                            </div>
                        </fieldset>

                        <div className="mt-6 grid gap-3 sm:grid-cols-2">
                            {services.map((service) => (
                                <button
                                    key={service.id}
                                    type="button"
                                    onClick={() => pickService(service)}
                                    className="rounded-2xl border border-zinc-200 p-4 text-left transition hover:border-teal-400 hover:shadow-sm focus:outline-2 focus:outline-offset-2 focus:outline-teal-600"
                                >
                                    <span className="block font-semibold text-zinc-900">{service.name}</span>
                                    <span className="mt-1 block text-xs text-zinc-500">
                                        ${Math.round(service.price_cents / 100)} · {service.duration_minutes} min
                                    </span>
                                </button>
                            ))}
                        </div>
                    </section>
                ) : null}

                {step === 2 ? (
                    <section className="mt-8">
                        <h2 className="text-lg font-semibold text-zinc-900">2. Pick a day and a real-time slot</h2>
                        <p className="mt-1 text-sm text-zinc-600">
                            {selectedService?.name} — {selectedService?.duration_minutes} minute visit.
                        </p>

                        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Available days">
                            {days.map((option) => (
                                <button
                                    key={option}
                                    type="button"
                                    onClick={() => setDay(option)}
                                    aria-pressed={day === option}
                                    className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                                        day === option
                                            ? 'border-teal-600 bg-teal-50 text-teal-800'
                                            : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50'
                                    }`}
                                >
                                    {formatDay(option)}
                                </button>
                            ))}
                        </div>

                        <div className="mt-6" aria-live="polite">
                            {!day ? (
                                <p className="text-sm text-zinc-500">Pick a day to see open slots.</p>
                            ) : loadingSlots ? (
                                <p className="text-sm text-zinc-500">Checking live availability…</p>
                            ) : slots.length === 0 ? (
                                <p className="text-sm text-zinc-600">
                                    No open slots on {formatDay(day)} — try another day, or call {clinic.phone} for
                                    same-day emergencies.
                                </p>
                            ) : (
                                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                                    {slots.map((option) => (
                                        <button
                                            key={option.slot}
                                            type="button"
                                            onClick={() => {
                                                setSlot(option);
                                                goToStep(3);
                                            }}
                                            className={`rounded-lg border px-3 py-2 text-sm font-semibold transition ${
                                                slot?.slot === option.slot
                                                    ? 'border-teal-600 bg-teal-600 text-white'
                                                    : 'border-zinc-200 text-zinc-700 hover:border-teal-400 hover:bg-teal-50'
                                            }`}
                                        >
                                            {option.time}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>

                        <button
                            type="button"
                            onClick={() => goToStep(1)}
                            className="mt-8 text-sm font-medium text-zinc-500 underline hover:text-zinc-800"
                        >
                            ← Change service
                        </button>
                    </section>
                ) : null}

                {step === 3 && slot ? (
                    <section className="mt-8">
                        <h2 className="text-lg font-semibold text-zinc-900">3. Confirm your visit</h2>

                        <p className="mt-3 rounded-xl border border-teal-200 bg-teal-50/60 p-4 text-sm">
                            <span className="font-semibold">{selectedService?.name}</span> — {slot.label} at {slot.time}
                            . You can still change this by going back.
                        </p>

                        <form className="mt-6 space-y-4" onSubmit={submit} noValidate>
                            <div>
                                <label htmlFor="patient_name" className="block text-sm font-medium text-zinc-700">
                                    Full name
                                </label>
                                <input
                                    id="patient_name"
                                    name="patient_name"
                                    type="text"
                                    required
                                    autoComplete="name"
                                    value={form.data.patient_name}
                                    onChange={(event) => form.setData('patient_name', event.target.value)}
                                    className="mt-1 block w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-2 focus:outline-offset-1 focus:outline-teal-600"
                                />
                                {form.errors.patient_name ? (
                                    <p className="mt-1 text-sm text-red-600">{form.errors.patient_name}</p>
                                ) : null}
                            </div>

                            <div className="grid gap-4 sm:grid-cols-2">
                                <div>
                                    <label htmlFor="patient_phone" className="block text-sm font-medium text-zinc-700">
                                        Phone
                                    </label>
                                    <input
                                        id="patient_phone"
                                        name="patient_phone"
                                        type="tel"
                                        required
                                        autoComplete="tel"
                                        placeholder="(512) 555-0100"
                                        value={form.data.patient_phone}
                                        onChange={(event) => form.setData('patient_phone', event.target.value)}
                                        className="mt-1 block w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-2 focus:outline-offset-1 focus:outline-teal-600"
                                    />
                                    {form.errors.patient_phone ? (
                                        <p className="mt-1 text-sm text-red-600">{form.errors.patient_phone}</p>
                                    ) : null}
                                </div>
                                <div>
                                    <label htmlFor="patient_email" className="block text-sm font-medium text-zinc-700">
                                        Email
                                    </label>
                                    <input
                                        id="patient_email"
                                        name="patient_email"
                                        type="email"
                                        required
                                        autoComplete="email"
                                        value={form.data.patient_email}
                                        onChange={(event) => form.setData('patient_email', event.target.value)}
                                        className="mt-1 block w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-2 focus:outline-offset-1 focus:outline-teal-600"
                                    />
                                    {form.errors.patient_email ? (
                                        <p className="mt-1 text-sm text-red-600">{form.errors.patient_email}</p>
                                    ) : null}
                                </div>
                            </div>

                            <fieldset>
                                <legend className="text-sm font-medium text-zinc-700">How are you paying?</legend>
                                <div className="mt-2 flex gap-2">
                                    {(['self_pay', 'insurance'] as const).map((option) => (
                                        <button
                                            key={option}
                                            type="button"
                                            onClick={() => form.setData('payment_option', option)}
                                            aria-pressed={form.data.payment_option === option}
                                            className={`rounded-lg border px-4 py-2 text-sm font-semibold transition ${
                                                form.data.payment_option === option
                                                    ? 'border-teal-600 bg-teal-50 text-teal-800'
                                                    : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50'
                                            }`}
                                        >
                                            {option === 'self_pay' ? 'Self-pay' : 'Insurance'}
                                        </button>
                                    ))}
                                </div>
                            </fieldset>

                            {form.data.payment_option === 'insurance' ? (
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div>
                                        <label
                                            htmlFor="insurance_carrier"
                                            className="block text-sm font-medium text-zinc-700"
                                        >
                                            Insurance carrier
                                        </label>
                                        <input
                                            id="insurance_carrier"
                                            name="insurance_carrier"
                                            type="text"
                                            value={form.data.insurance_carrier}
                                            onChange={(event) => form.setData('insurance_carrier', event.target.value)}
                                            className="mt-1 block w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                                        />
                                    </div>
                                    <div>
                                        <label
                                            htmlFor="insurance_member_id"
                                            className="block text-sm font-medium text-zinc-700"
                                        >
                                            Member ID (optional)
                                        </label>
                                        <input
                                            id="insurance_member_id"
                                            name="insurance_member_id"
                                            type="text"
                                            value={form.data.insurance_member_id}
                                            onChange={(event) =>
                                                form.setData('insurance_member_id', event.target.value)
                                            }
                                            className="mt-1 block w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                                        />
                                    </div>
                                </div>
                            ) : null}

                            <div>
                                <label htmlFor="notes" className="block text-sm font-medium text-zinc-700">
                                    Anything we should know? (optional)
                                </label>
                                <textarea
                                    id="notes"
                                    name="notes"
                                    rows={3}
                                    value={form.data.notes}
                                    onChange={(event) => form.setData('notes', event.target.value)}
                                    className="mt-1 block w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                                />
                                {form.errors.notes ? (
                                    <p className="mt-1 text-sm text-red-600">{form.errors.notes}</p>
                                ) : null}
                            </div>

                            {form.errors.slot_start ? (
                                <p
                                    className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                                    role="alert"
                                >
                                    {form.errors.slot_start}{' '}
                                    <button
                                        type="button"
                                        className="font-semibold underline"
                                        onClick={() => setStep(2)}
                                    >
                                        Pick another slot
                                    </button>
                                </p>
                            ) : null}

                            <button
                                type="submit"
                                disabled={form.processing}
                                className="w-full rounded-lg bg-teal-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-teal-500 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                            >
                                {form.processing ? 'Confirming…' : 'Confirm appointment'}
                            </button>
                            <p className="text-xs text-zinc-500">
                                No payment is taken online. You pay at the visit, and we tell you the price before
                                anything starts.
                            </p>
                        </form>

                        <button
                            type="button"
                            onClick={() => goToStep(2)}
                            className="mt-6 text-sm font-medium text-zinc-500 underline hover:text-zinc-800"
                        >
                            ← Change date or time
                        </button>
                    </section>
                ) : null}
            </div>
        </ClinicLayout>
    );
}
