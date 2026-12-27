import { CLINIC, FAQS, SITE_URL } from './facts';

/** JSON-LD builders for the unified @graph (AIO layer). */

export function clinicGraph(): Record<string, unknown> {
    return {
        '@context': 'https://schema.org',
        '@graph': [
            {
                '@type': 'Dentist',
                '@id': `${SITE_URL}/#clinic`,
                name: CLINIC.name,
                legalName: CLINIC.legalName,
                telephone: CLINIC.phone,
                email: CLINIC.email,
                url: SITE_URL,
                address: {
                    '@type': 'PostalAddress',
                    streetAddress: CLINIC.street,
                    addressLocality: CLINIC.city,
                    addressRegion: CLINIC.state,
                    postalCode: CLINIC.zip,
                    addressCountry: 'US',
                },
                geo: { '@type': 'GeoCoordinates', latitude: CLINIC.latitude, longitude: CLINIC.longitude },
                openingHoursSpecification: [
                    { days: ['Tuesday', 'Wednesday', 'Thursday'], opens: '08:00', closes: '17:00' },
                    { days: ['Monday'], opens: '08:00', closes: '17:00' },
                    { days: ['Friday'], opens: '08:00', closes: '15:00' },
                    { days: ['Saturday'], opens: '09:00', closes: '13:00' },
                ],
                priceRange: '$$',
                medicalSpecialty: 'Dentistry',
                areaServed: `${CLINIC.city}, ${CLINIC.state}`,
            },
            {
                '@type': 'WebSite',
                '@id': `${SITE_URL}/#website`,
                url: SITE_URL,
                name: CLINIC.name,
                publisher: { '@id': `${SITE_URL}/#clinic` },
                potentialAction: {
                    '@type': 'SearchAction',
                    target: `${SITE_URL}/services?q={search_term_string}`,
                    'query-input': 'required name=search_term_string',
                },
            },
        ],
    };
}

export function breadcrumbSchema(items: { label: string; href?: string }[]): Record<string, unknown> {
    return {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: items.map((item, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: item.label,
            item: item.href ? `${SITE_URL}${item.href}` : SITE_URL,
        })),
    };
}

export function faqSchema(): Record<string, unknown> {
    return {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: FAQS.map(([question, answer]) => ({
            '@type': 'Question',
            name: question,
            acceptedAnswer: { '@type': 'Answer', text: answer },
        })),
    };
}

export function serviceSchema(service: {
    name: string;
    slug: string;
    description: string;
    price_cents: number;
    duration_minutes: number;
}): Record<string, unknown> {
    return {
        '@context': 'https://schema.org',
        '@type': 'MedicalProcedure',
        name: service.name,
        description: service.description,
        url: `${SITE_URL}/services/${service.slug}`,
        howPerformed: undefined,
        preparation: undefined,
        followup: undefined,
        offers: {
            '@type': 'Offer',
            price: (service.price_cents / 100).toFixed(2),
            priceCurrency: 'USD',
            availability: 'https://schema.org/InStock',
        },
        provider: { '@id': `${SITE_URL}/#clinic` },
    };
}

export function metadataFor(title: string, description: string, path: string): { title: string; description: string; alternates: { canonical: string } } {
    return {
        title,
        description,
        alternates: { canonical: path },
    };
}
