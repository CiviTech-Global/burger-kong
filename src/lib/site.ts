import type { Metadata } from 'next';
export const NAME = 'BURGER KONG!';
export const BASE = process.env.NEXT_PUBLIC_BASE ?? '';
export const SITE = process.env.NEXT_PUBLIC_SITE ?? 'http://localhost:3000';
/** False on the browse-only copy, which has no server and so can't take orders. */
export const LIVE = process.env.NEXT_PUBLIC_LIVE === '1';
/** Adds the folder the site is served from to a root-relative address. */
export const asset = (path: string) => (path.startsWith('/') ? BASE + path : path);
export function meta(title: string, description: string, path: string, image = '/share.jpg'): Metadata {
  const url = `${SITE}${path}`, images = [image.startsWith('http') ? image : `${SITE}${image}`];
  return { title, description, alternates: { canonical: url }, openGraph: { title, description, url, siteName: NAME, type: 'website', images }, twitter: { card: 'summary_large_image', title, description, images } };
}
