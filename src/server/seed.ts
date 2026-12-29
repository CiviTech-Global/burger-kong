import { count } from 'drizzle-orm';
import { CATEGORIES, GROUPS, PRODUCTS, PROMOS, ZONES } from '../content/sample.ts';
import { SAMPLE_SETTINGS } from '../lib/settings.ts';
import type { Db } from './db.ts';
import * as t from './schema.ts';

/** Fills an empty menu with the marked samples. A menu with anything in it is left alone. */
export async function seedSamples(db: Db) {
  const [n] = await db.select({ n: count() }).from(t.categories);
  if (n!.n) return;
  await db.transaction(async (tx) => {
    await tx.insert(t.categories).values(CATEGORIES);
    await tx.insert(t.groups).values(GROUPS.map((g, position) => ({ ...g, position })));
    await tx.insert(t.products).values(PRODUCTS.map(({ category, kingdom: _, ...p }) => ({ ...p, categoryId: category })));
    await tx.insert(t.promos).values(PROMOS.map((p) => ({ ...p, startsAt: p.startsAt ? new Date(p.startsAt) : null, endsAt: p.endsAt ? new Date(p.endsAt) : null })));
    await tx.insert(t.zones).values(ZONES);
    await tx.insert(t.settings).values({ key: 'shop', value: SAMPLE_SETTINGS }).onConflictDoNothing();
  });
}
