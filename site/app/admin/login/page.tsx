import { redirect } from 'next/navigation';
import type { Metadata } from 'next';

import LoginForm from '@/components/login-form';
import { adminEmail } from '@/lib/auth';

export const metadata: Metadata = {
    title: 'Admin sign in',
    robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

export default async function AdminLoginPage() {
    if (await adminEmail()) {
        redirect('/admin/dashboard');
    }

    return (
        <div className="flex min-h-[60vh] items-center justify-center px-4">
            <LoginForm />
        </div>
    );
}
