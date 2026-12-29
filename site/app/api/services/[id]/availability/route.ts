import { NextResponse } from 'next/server';

import { availableSlots } from '@/lib/booking';

export const dynamic = 'force-dynamic';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const serviceId = Number(id);
    const url = new URL(request.url);
    const day = url.searchParams.get('date') ?? '';
    const dentistParam = url.searchParams.get('dentist_id');
    const dentistId = dentistParam && Number.isInteger(Number(dentistParam)) && Number(dentistParam) > 0 ? Number(dentistParam) : null;

    if (!Number.isInteger(serviceId) || !/^\d{4}-\d{2}-\d{2}$/.test(day)) {
        return NextResponse.json({ error: 'Invalid service or date.' }, { status: 422 });
    }

    const result = await availableSlots(serviceId, day, dentistId);

    if ('error' in result) {
        return NextResponse.json({ error: result.error }, { status: 422 });
    }

    return NextResponse.json({ slots: result });
}
