import { SITE } from '../../lib/site.ts';
export const dynamic = 'force-static';
export const GET = () => new Response(`User-agent: *\nDisallow: /admin/\nDisallow: /account/\nDisallow: /checkout/\nDisallow: /order/\nDisallow: /api/\nAllow: /api/media/\n\nSitemap: ${SITE}/sitemap.xml\n`, { headers: { 'Content-Type': 'text/plain' } });
