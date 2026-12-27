import { activeServices } from '@/lib/db';
import { SITE_URL } from '@/lib/facts';

export const dynamic = 'force-dynamic';

export async function GET() {
    const services = await activeServices();
    const staticPaths = ['/', '/services', '/book', '/faq', '/about', '/insurance', '/contact'];
    const now = new Date().toISOString().slice(0, 10);
    const urls = [
        ...staticPaths.map((path) => `  <url><loc>${SITE_URL}${path}</loc><lastmod>${now}</lastmod></url>`),
        ...services.map((service) => `  <url><loc>${SITE_URL}/services/${service.slug}</loc><lastmod>${now}</lastmod></url>`),
    ];

    return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`, {
        headers: { 'Content-Type': 'application/xml' },
    });
}
