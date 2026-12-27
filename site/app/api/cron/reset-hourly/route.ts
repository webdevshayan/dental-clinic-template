import { NextResponse } from 'next/server';

import { resetDemoData } from '@/lib/reset';

export const dynamic = 'force-dynamic';

/**
 * Vercel Cron target (hourly): restores canonical demo data in one
 * transaction. Protect with the CRON_SECRET Vercel injects when configured.
 */
export async function GET(request: Request) {
    const secret = process.env.CRON_SECRET;
    const authorization = request.headers.get('authorization');

    if (secret && authorization !== `Bearer ${secret}`) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const result = await resetDemoData();

    return NextResponse.json(result);
}
