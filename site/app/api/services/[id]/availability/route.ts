import { NextResponse } from 'next/server';

import { availableSlots } from '@/lib/booking';

export const dynamic = 'force-dynamic';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const serviceId = Number(id);
    const day = new URL(request.url).searchParams.get('date') ?? '';

    if (!Number.isInteger(serviceId) || !/^\d{4}-\d{2}-\d{2}$/.test(day)) {
        return NextResponse.json({ error: 'Invalid service or date.' }, { status: 422 });
    }

    const result = await availableSlots(serviceId, day);

    if ('error' in result) {
        return NextResponse.json({ error: result.error }, { status: 422 });
    }

    return NextResponse.json({ slots: result });
}
