import { requirePatient } from '@/lib/auth';
import { ReviewForm } from '@/components/portal-widgets';
import { ensureReady, query } from '@/lib/db';
import { CLINIC, priceLabel } from '@/lib/facts';

export const dynamic = 'force-dynamic';

interface HistoryAppointment {
    id: number;
    slot_start: string;
    status: string;
    payment_option: string;
    price_cents: number;
    service_name: string;
    dentist_name: string | null;
    review_id: number | null;
    review_rating: number | null;
    review_status: string | null;
}

export default async function PortalHistory() {
    const patient = await requirePatient();
    await ensureReady();

    const rows = await query<HistoryAppointment>(
        `SELECT a.id, a.slot_start, a.status, a.payment_option, s.price_cents, s.name AS service_name, d.name AS dentist_name,
                r.id AS review_id, r.rating AS review_rating, r.status AS review_status
         FROM appointments a
         JOIN services s ON s.id = a.service_id
         LEFT JOIN dentists d ON d.id = a.dentist_id
         LEFT JOIN reviews r ON r.appointment_id = a.id
         WHERE a.patient_id = ? AND (a.status != 'confirmed' OR a.slot_start <= ?)
         ORDER BY a.slot_start DESC LIMIT 50`,
        [patient.id, new Date().toISOString()],
    );

    return (
        <div className="space-y-4">
            {rows.map((appointment) => (
                <div key={appointment.id} className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className="font-semibold text-spruce">
                            {new Intl.DateTimeFormat('en-US', {
                                timeZone: CLINIC.timezone,
                                weekday: 'short',
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric',
                                hour: 'numeric',
                                minute: '2-digit',
                            }).format(new Date(appointment.slot_start))}
                        </p>
                        <span
                            className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                                appointment.status === 'completed'
                                    ? 'bg-zinc-100 text-zinc-700'
                                    : appointment.status === 'cancelled'
                                      ? 'bg-amber-50 text-amber-800'
                                      : 'bg-red-50 text-red-700'
                            }`}
                        >
                            {appointment.status.replace('_', ' ')}
                        </span>
                    </div>
                    <p className="mt-2 text-sm text-zinc-700">
                        {appointment.service_name} · with {appointment.dentist_name ?? 'first available provider'}
                    </p>
                    <p className="text-sm text-zinc-500">
                        {appointment.payment_option === 'insurance' ? 'Insurance billed' : `Self-pay ${priceLabel(appointment.price_cents)}`}
                    </p>

                    {appointment.status === 'completed' && !appointment.review_id && (
                        <div className="mt-4 border-t border-zinc-100 pt-4">
                            <ReviewForm appointmentId={appointment.id} />
                        </div>
                    )}

                    {appointment.review_id && appointment.review_status === 'approved' && (
                        <p className="mt-3 text-sm text-teal-800">
                            <span className="text-amber-500" aria-hidden>
                                {'★'.repeat(appointment.review_rating ?? 0)}
                            </span>{' '}
                            Your review is published — thank you.
                        </p>
                    )}

                    {appointment.review_id && appointment.review_status === 'pending' && (
                        <p className="mt-3 text-sm text-zinc-500">Your review is awaiting moderation — thank you.</p>
                    )}
                </div>
            ))}

            {rows.length === 0 && <p className="rounded-2xl border border-dashed border-zinc-300 bg-white p-8 text-center text-sm text-zinc-400">No past visits yet.</p>}
        </div>
    );
}
