import type { Metadata } from 'next';

import { InquiryRow } from '@/components/admin-widgets';
import { AdminChrome } from '@/components/admin';
import { requireAdmin } from '@/lib/auth';
import { ensureReady, query } from '@/lib/db';

export const metadata: Metadata = {
    title: 'Admin · Inquiries',
    robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

interface InquiryRecord {
    id: number;
    ref: string;
    name: string;
    email: string;
    phone: string;
    topic: string;
    message: string;
    status: string;
    admin_note: string;
    created_at: string;
}

export default async function AdminInquiries() {
    const admin = await requireAdmin();
    await ensureReady();

    const inquiries = await query<InquiryRecord>(
        `SELECT id, ref, name, email, phone, topic, message, status, admin_note, created_at
         FROM inquiries
         ORDER BY CASE WHEN topic = 'emergency' AND status != 'resolved' THEN 0 ELSE 1 END, created_at DESC
         LIMIT 200`,
    );

    const open = inquiries.filter((inquiry) => inquiry.status !== 'resolved').length;

    return (
        <AdminChrome email={admin.email} title="Inquiries">
            <p className="text-sm text-zinc-500">
                Every message from the website lands here. Emergency topics float to the top — call those patients first.
            </p>
            <div className="mt-6 space-y-4">
                {inquiries.map((inquiry) => (
                    <InquiryRow key={inquiry.id} inquiry={inquiry} />
                ))}
                {inquiries.length === 0 && (
                    <p className="rounded-2xl border border-dashed border-zinc-300 bg-white p-8 text-center text-sm text-zinc-400">
                        No inquiries yet — they arrive when patients use the contact form.
                    </p>
                )}
            </div>
            {inquiries.length > 0 && (
                <p className="mt-4 text-xs text-zinc-400">
                    {open} open · {inquiries.length - open} resolved
                </p>
            )}
        </AdminChrome>
    );
}
