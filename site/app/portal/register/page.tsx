import Link from 'next/link';
import { redirect } from 'next/navigation';

import { PortalRegisterForm } from '@/components/portal-widgets';
import { currentPatient } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function PortalRegisterPage() {
    if (await currentPatient()) {
        redirect('/portal');
    }

    return (
        <div className="mx-auto max-w-sm">
            <PortalRegisterForm />
            <p className="mt-4 text-center text-sm text-zinc-500">
                Already have an account?{' '}
                <Link href="/portal/login" className="font-semibold text-teal-800 hover:underline">
                    Sign in
                </Link>
            </p>
        </div>
    );
}
