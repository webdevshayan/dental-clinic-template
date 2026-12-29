import type { Metadata } from 'next';

import { Footer, Header, MobileBookingBar } from '@/components/chrome';
import { JsonLd } from '@/components/storefront';
import { CLINIC } from '@/lib/facts';
import { clinicGraph } from '@/lib/seo';
import './globals.css';

export const metadata: Metadata = {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'https://dental-clinic-template.vercel.app'),
    title: {
        default: `${CLINIC.name} — ${CLINIC.city}, ${CLINIC.state} Family Dentist`,
        template: `%s · ${CLINIC.name}`,
    },
    description: CLINIC.tagline,
    openGraph: {
        siteName: CLINIC.name,
        type: 'website',
        locale: 'en_US',
    },
    robots: { index: true, follow: true },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
    return (
        <html lang="en">
            <body className="min-h-screen bg-cream text-zinc-900 antialiased">
                <JsonLd schema={clinicGraph()} />
                <Header />
                <main className="pb-4">{children}</main>
                <Footer />
                <MobileBookingBar />
            </body>
        </html>
    );
}
