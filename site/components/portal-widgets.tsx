'use client';

import { useActionState } from 'react';
import { useState, useTransition } from 'react';

import { cancelAppointmentAction, loginAction, registerAction, submitReviewAction } from '@/app/portal/actions';

const fieldClass = 'mt-1 w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm focus:border-teal-600 focus:ring-1 focus:ring-teal-600 focus:outline-none';

export function PortalLoginForm() {
    const [state, formAction, pending] = useActionState(loginAction, undefined);

    return (
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-spruce">Sign in</h2>
            <p className="mt-1 text-sm text-zinc-500">Your booked visits appear here automatically (matched by email).</p>
            {state?.error && (
                <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
                    {state.error}
                </p>
            )}
            <form action={formAction} className="mt-4 space-y-4">
                <div>
                    <label htmlFor="portal-email" className="block text-sm font-medium text-zinc-700">
                        Email
                    </label>
                    <input id="portal-email" name="email" type="email" autoComplete="email" required className={fieldClass} />
                </div>
                <div>
                    <label htmlFor="portal-password" className="block text-sm font-medium text-zinc-700">
                        Password
                    </label>
                    <input id="portal-password" name="password" type="password" autoComplete="current-password" required className={fieldClass} />
                </div>
                <button
                    type="submit"
                    disabled={pending}
                    className="w-full rounded-full bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                >
                    {pending ? 'Signing in…' : 'Sign in'}
                </button>
            </form>
        </div>
    );
}

export function PortalRegisterForm() {
    const [state, formAction, pending] = useActionState(registerAction, undefined);

    return (
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-spruce">Create your account</h2>
            <p className="mt-1 text-sm text-zinc-500">
                Booked with the same email before? Your visits attach automatically.
            </p>
            {state?.error && (
                <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
                    {state.error}
                </p>
            )}
            <form action={formAction} className="mt-4 space-y-4">
                <div>
                    <label htmlFor="reg-name" className="block text-sm font-medium text-zinc-700">
                        Full name
                    </label>
                    <input id="reg-name" name="name" autoComplete="name" required maxLength={120} className={fieldClass} />
                </div>
                <div>
                    <label htmlFor="reg-email" className="block text-sm font-medium text-zinc-700">
                        Email
                    </label>
                    <input id="reg-email" name="email" type="email" autoComplete="email" required className={fieldClass} />
                </div>
                <div>
                    <label htmlFor="reg-phone" className="block text-sm font-medium text-zinc-700">
                        Phone (optional)
                    </label>
                    <input id="reg-phone" name="phone" type="tel" autoComplete="tel" maxLength={40} className={fieldClass} />
                </div>
                <div>
                    <label htmlFor="reg-password" className="block text-sm font-medium text-zinc-700">
                        Password (at least 8 characters)
                    </label>
                    <input id="reg-password" name="password" type="password" autoComplete="new-password" required minLength={8} className={fieldClass} />
                </div>
                <button
                    type="submit"
                    disabled={pending}
                    className="w-full rounded-full bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                >
                    {pending ? 'Creating…' : 'Create account'}
                </button>
            </form>
        </div>
    );
}

export function CancelButton({ appointmentId }: { appointmentId: number }) {
    const [confirming, setConfirming] = useState(false);
    const [feedback, setFeedback] = useState<string | null>(null);
    const [pending, startTransition] = useTransition();

    if (!confirming) {
        return (
            <button
                type="button"
                onClick={() => setConfirming(true)}
                className="rounded-full border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-50"
            >
                Cancel this visit
            </button>
        );
    }

    return (
        <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm text-zinc-600">Cancel this appointment? The slot frees up for other patients.</p>
            <button
                type="button"
                disabled={pending}
                onClick={() =>
                    startTransition(async () => {
                        const result = await cancelAppointmentAction(appointmentId);

                        setFeedback(result.error ?? 'Cancelled — the visit is off your schedule.');
                        setConfirming(false);
                    })
                }
                className="rounded-full bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
            >
                Yes, cancel it
            </button>
            <button
                type="button"
                onClick={() => setConfirming(false)}
                className="rounded-full border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-50"
            >
                Keep it
            </button>
            {feedback && <p className="w-full text-sm text-zinc-600">{feedback}</p>}
        </div>
    );
}

export function ReviewForm({ appointmentId }: { appointmentId: number }) {
    const [rating, setRating] = useState(0);
    const [comment, setComment] = useState('');
    const [feedback, setFeedback] = useState<string | null>(null);
    const [done, setDone] = useState(false);
    const [pending, startTransition] = useTransition();

    if (done) {
        return <p className="text-sm text-teal-800">Thank you — your review was sent to the front desk for approval.</p>;
    }

    return (
        <div>
            <p className="text-sm font-semibold text-zinc-700">How was your visit?</p>
            <div className="mt-2 flex items-center gap-1" role="radiogroup" aria-label="Rating">
                {[1, 2, 3, 4, 5].map((star) => (
                    <button
                        key={star}
                        type="button"
                        onClick={() => setRating(star)}
                        aria-label={`${star} star${star === 1 ? '' : 's'}`}
                        className={`text-2xl leading-none ${star <= rating ? 'text-amber-500' : 'text-zinc-300 hover:text-amber-400'}`}
                    >
                        ★
                    </button>
                ))}
            </div>
            <textarea
                rows={3}
                maxLength={1000}
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                placeholder="What stood out? (optional)"
                aria-label="Review comment"
                className={`${fieldClass} mt-3`}
            />
            {feedback && <p className="mt-2 text-sm text-red-600">{feedback}</p>}
            <button
                type="button"
                disabled={rating === 0 || pending}
                onClick={() =>
                    startTransition(async () => {
                        const result = await submitReviewAction(appointmentId, rating, comment);

                        if (result.error) {
                            setFeedback(result.error);
                        } else {
                            setDone(true);
                        }
                    })
                }
                className="mt-3 rounded-full bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
            >
                {pending ? 'Sending…' : 'Send review'}
            </button>
        </div>
    );
}
