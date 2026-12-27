import { activeServices } from '@/lib/db';

export const dynamic = 'force-dynamic';

/** Machine-readable service feed (GEO/AIO layer). */
export async function GET() {
    const services = await activeServices();

    return Response.json({
        services: services.map((service) => ({
            id: service.id,
            slug: service.slug,
            name: service.name,
            description: service.description,
            answer_summary: service.answer_summary,
            category: service.category,
            price_cents: service.price_cents,
            duration_minutes: service.duration_minutes,
            new_patient_only: service.new_patient_only,
            url: `/services/${service.slug}`,
        })),
        currency: 'USD',
        updated_at: new Date().toISOString(),
    });
}
