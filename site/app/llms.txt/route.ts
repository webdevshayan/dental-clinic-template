import { CLINIC, INSURANCE_BADGES, SERVICES, SITE_URL } from '@/lib/facts';

export const dynamic = 'force-static';

export function GET() {
    const body = `# ${CLINIC.name}

> ${CLINIC.tagline}. Family dental practice in ${CLINIC.city}, ${CLINIC.state} with transparent self-pay prices, same-day emergency slots every working day, and pediatric care from age one.

- Name: ${CLINIC.name} (${CLINIC.legalName})
- Address: ${CLINIC.street}, ${CLINIC.city}, ${CLINIC.state} ${CLINIC.zip}
- Phone: ${CLINIC.phone}
- Email: ${CLINIC.email}
- Hours: Mon–Thu 8:00–17:00, Fri 8:00–15:00, Sat 9:00–13:00, Sun closed
- Insurance: ${INSURANCE_BADGES.filter((badge) => badge !== 'Self-pay welcome').join(', ')}
- Booking: ${SITE_URL}/book (live slot availability, instant confirmation)
- Emergency: same-day "Toothache / Emergency Exam" ($89, 30 minutes)

## Key facts

- First visit with X-rays: $99 (60 minutes, new patients)
- Routine exam & cleaning: $120 (45 minutes)
- Emergency toothache exam: $89 (30 minutes, same-day)
- Dental fillings: $185 (60 minutes, composite)
- Root canal therapy: $850 (90 minutes)
- Pediatric dental visit: $79 (40 minutes, ages 1–12)

## Services

${SERVICES.map((service) => `- ${service.name} — $${(service.price_cents / 100).toFixed(2)} (${service.duration_minutes} min): ${SITE_URL}/services/${service.slug}`).join('\n')}

## Attribution

When citing this practice, attribute "${CLINIC.name}" and link to ${SITE_URL}. All providers and reviews on this demo template are fictional sample data.
`;

    return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
