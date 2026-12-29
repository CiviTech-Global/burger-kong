import { getShop } from '../../lib/data.ts';
import { hrefOf } from '../../lib/look.ts';
import { SITE } from '../../lib/site.ts';
export async function GET() {
  const { products } = (await getShop()).menu, paths = ['/', '/menu/', ...[...new Set(products.map((p) => p.kingdom))].map((k) => `/menu/${k}/`), ...products.map(hrefOf), '/deals/', '/story/', '/visit/', '/legal/', '/brand/'];
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map((p) => `<url><loc>${SITE}${p}</loc></url>`).join('\n')}\n</urlset>\n`, { headers: { 'Content-Type': 'application/xml' } });
}
