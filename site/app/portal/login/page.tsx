import Link from 'next/link';
import { redirect } from 'next/navigation';

import { PortalLoginForm } from '@/components/portal-widgets';
import { currentPatient } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function PortalLoginPage() {
    if (await currentPatient()) {
        redirect('/portal');
    }

    return (
        <div className="mx-auto max-w-sm">
            <PortalLoginForm />
            <p className="mt-4 text-center text-sm text-zinc-500">
                New here?{' '}
                <Link href="/portal/register" className="font-semibold text-teal-800 hover:underline">
                    Create an account
                </Link>
            </p>
        </div>
    );
}
