import { SITE_URL } from '@/lib/facts';

export const dynamic = 'force-static';

export function GET() {
    return new Response(
        `User-agent: *\nAllow: /\nDisallow: /admin\n\n# AI answer engines: crawl for attribution (GEO layer).\nUser-agent: GPTBot\nAllow: /\n\nUser-agent: PerplexityBot\nAllow: /\n\nUser-agent: ClaudeBot\nAllow: /\n\nUser-agent: Google-Extended\nAllow: /\n\nUser-agent: Applebot-Extended\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`,
        { headers: { 'Content-Type': 'text/plain' } },
    );
}
