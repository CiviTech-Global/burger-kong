import { connection } from 'next/server';
import { cache } from 'react';
import { MENU, PROMOS, ZONES } from '../content/sample.ts';
import { SAMPLE_SETTINGS } from './settings.ts';
import type { Review, Shop } from './types.ts';
import { LIVE } from './site.ts';

// Pages read from here and don't know which site they're on: the live one asks the database on each visit,
// the static copy uses the sample menu at build time.
export const getShop = cache(async (): Promise<Shop> => {
  if (!LIVE) return { menu: MENU, promos: PROMOS.filter((p) => !p.code || p.featured).map(({ maxUses: _m, perCustomer: _p, active: _a, ...p }) => p), zones: ZONES, settings: SAMPLE_SETTINGS, onlinePayment: false, emails: false };
  await connection();
  const [{ services }, { readShop }] = await Promise.all([import('../server/services.ts'), import('../server/shop.ts')]);
  return readShop(await services());
});
export const getReviews = cache(async (): Promise<Review[]> => {
  if (!LIVE) return [];
  await connection();
  const [{ services }, { publishedReviews }] = await Promise.all([import('../server/services.ts'), import('../server/shop.ts')]);
  return publishedReviews((await services()).db);
});
