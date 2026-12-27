import { redirect } from 'next/navigation';
import type { Metadata } from 'next';

import { adminEmail } from '@/lib/auth';

export const metadata: Metadata = { robots: { index: false, follow: false } };

export const dynamic = 'force-dynamic';

export default async function AdminEntry() {
    redirect((await adminEmail()) ? '/admin/dashboard' : '/admin/login');
}
