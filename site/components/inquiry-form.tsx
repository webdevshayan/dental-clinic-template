'use client';

import { useState } from 'react';

const TOPICS = [
    { value: 'general', label: 'General question' },
    { value: 'insurance', label: 'Insurance & pricing' },
    { value: 'emergency', label: 'Dental emergency (call us too)' },
    { value: 'billing', label: 'Billing statement' },
];

export default function InquiryForm() {
    const [form, setForm] = useState({ name: '', email: '', phone: '', topic: 'general', message: '', consent: false });
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [error, setError] = useState<string | null>(null);
    const [ref, setRef] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);

    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        setSubmitting(true);
        setError(null);
        setErrors({});

        try {
            const response = await fetch('/api/inquiries', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(form),
            });
            const data = (await response.json()) as { ref?: string; error?: string; errors?: Record<string, string> };

            if (response.ok && data.ref) {
                setRef(data.ref);
            } else {
                setErrors(data.errors ?? {});
                setError(data.error ?? Object.values(data.errors ?? {})[0] ?? 'Could not send your message. Please try again.');
            }
        } catch {
            setError('Network error. Please try again or call us.');
        } finally {
            setSubmitting(false);
        }
    };

    const fieldClass = 'mt-1 w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm focus:border-teal-600 focus:ring-1 focus:ring-teal-600 focus:outline-none';

    if (ref) {
        return (
            <div className="rounded-2xl border border-teal-200 bg-teal-50/60 p-6 text-center">
                <span aria-hidden className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-teal-600 text-xl text-white">
                    ✓
                </span>
                <h2 className="mt-3 text-lg font-bold text-zinc-900">Message received</h2>
                <p className="mt-1 text-sm text-teal-900">
                    Your reference is <span className="rounded bg-white px-2 py-0.5 font-mono font-bold">{ref}</span>. Our front desk replies within one
                    business day — emergencies are called first.
                </p>
            </div>
        );
    }

    return (
        <form onSubmit={submit} className="space-y-4">
            {error && (
                <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
                    {error}
                </p>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
                <div>
                    <label htmlFor="inq-name" className="block text-sm font-medium text-zinc-700">
                        Your name
                    </label>
                    <input
                        id="inq-name"
                        value={form.name}
                        maxLength={120}
                        required
                        onChange={(event) => setForm({ ...form, name: event.target.value })}
                        className={fieldClass}
                    />
                    {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name}</p>}
                </div>
                <div>
                    <label htmlFor="inq-email" className="block text-sm font-medium text-zinc-700">
                        Email
                    </label>
                    <input
                        id="inq-email"
                        type="email"
                        value={form.email}
                        maxLength={255}
                        required
                        onChange={(event) => setForm({ ...form, email: event.target.value })}
                        className={fieldClass}
                    />
                    {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email}</p>}
                </div>
                <div>
                    <label htmlFor="inq-phone" className="block text-sm font-medium text-zinc-700">
                        Phone (optional)
                    </label>
                    <input
                        id="inq-phone"
                        type="tel"
                        value={form.phone}
                        maxLength={40}
                        onChange={(event) => setForm({ ...form, phone: event.target.value })}
                        className={fieldClass}
                    />
                    {errors.phone && <p className="mt-1 text-xs text-red-600">{errors.phone}</p>}
                </div>
                <div>
                    <label htmlFor="inq-topic" className="block text-sm font-medium text-zinc-700">
                        What is this about?
                    </label>
                    <select id="inq-topic" value={form.topic} onChange={(event) => setForm({ ...form, topic: event.target.value })} className={fieldClass}>
                        {TOPICS.map((topic) => (
                            <option key={topic.value} value={topic.value}>
                                {topic.label}
                            </option>
                        ))}
                    </select>
                </div>
            </div>
            <div>
                <label htmlFor="inq-message" className="block text-sm font-medium text-zinc-700">
                    How can we help?
                </label>
                <textarea
                    id="inq-message"
                    rows={4}
                    maxLength={2000}
                    required
                    value={form.message}
                    onChange={(event) => setForm({ ...form, message: event.target.value })}
                    className={fieldClass}
                    placeholder="For example: does my Delta Dental PPO cover a crown? Can I move my Thursday cleaning?"
                />
                {errors.message && <p className="mt-1 text-xs text-red-600">{errors.message}</p>}
            </div>
            <label className="flex items-start gap-2 text-xs text-zinc-600">
                <input type="checkbox" required checked={form.consent} onChange={(event) => setForm({ ...form, consent: event.target.checked })} className="mt-0.5" />
                I agree that the practice may contact me about this message.
            </label>
            <button
                type="submit"
                disabled={submitting}
                className="rounded-full bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
            >
                {submitting ? 'Sending…' : 'Send message'}
            </button>
        </form>
    );
}
