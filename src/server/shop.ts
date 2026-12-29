import { and, asc, eq, inArray, ne } from 'drizzle-orm';
import { running } from '../lib/pricing.ts';
import { withDefaults } from '../lib/settings.ts';
import type { Menu, Product, Promo, PublicPromo, Settings, Shop, Zone } from '../lib/types.ts';
import type { Db } from './db.ts';
import * as t from './schema.ts';
import type { Services } from './services.ts';

export type Tx = Pick<Db, 'select' | 'insert' | 'update' | 'delete' | 'execute'>;
export const readSettings = async (db: Tx): Promise<Settings> => withDefaults((await db.select().from(t.settings).where(eq(t.settings.key, 'shop')))[0]?.value);

/** With `all`, hidden items are included: only for administration. */
export async function readMenu(db: Tx, all = false): Promise<Menu> {
  const [categories, rows, groups] = await Promise.all([
    db.select().from(t.categories).orderBy(asc(t.categories.position), asc(t.categories.name)),
    db.select({ p: t.products, kingdom: t.categories.kingdom }).from(t.products).innerJoin(t.categories, eq(t.categories.id, t.products.categoryId)).where(all ? undefined : ne(t.products.status, 'hidden')).orderBy(asc(t.categories.position), asc(t.products.position), asc(t.products.name)),
    db.select().from(t.groups).orderBy(asc(t.groups.position), asc(t.groups.name)),
  ]);
  const products = rows.map(({ p: { categoryId, updatedAt: _, ...p }, kingdom }): Product => ({ ...p, category: categoryId, kingdom }));
  return { categories, products, groups: groups.map(({ position: _, ...g }) => g) };
}
export const readZones = async (db: Tx): Promise<Zone[]> => db.select().from(t.zones).where(eq(t.zones.active, true)).orderBy(asc(t.zones.position), asc(t.zones.name));
export const toPromo = ({ createdAt: _, startsAt, endsAt, ...p }: typeof t.promos.$inferSelect): Promo => ({ ...p, startsAt: startsAt?.toISOString() ?? null, endsAt: endsAt?.toISOString() ?? null });
export const readPromos = async (db: Tx): Promise<Promo[]> => (await db.select().from(t.promos).where(eq(t.promos.active, true)).orderBy(asc(t.promos.createdAt))).map(toPromo);
const publicPromo = ({ maxUses: _m, perCustomer: _p, active: _a, ...p }: Promo): PublicPromo => p;

/** Everything a visitor may see. Codes the restaurant hasn't chosen to feature are left out, so they stay private. */
export async function readShop({ db, pay, mail }: Services, now = new Date()): Promise<Shop> {
  const [menu, settings, zones, promos] = await Promise.all([readMenu(db), readSettings(db), readZones(db), readPromos(db)]);
  return { menu, settings, zones: settings.ordering.delivery ? zones : [], promos: promos.filter((p) => (!p.code || p.featured) && running(p, now, settings.timeZone)).map(publicPromo), onlinePayment: !!pay && settings.ordering.payOnline, emails: !!mail };
}
export const publishedReviews = async (db: Db) => (await db.select().from(t.reviews).where(eq(t.reviews.published, true)).orderBy(asc(t.reviews.createdAt)).limit(12)).map((r) => ({ id: r.id, name: r.name, rating: r.rating, body: r.body, createdAt: r.createdAt.toISOString() }));
export const productsIn = (db: Tx, ids: string[]) => (ids.length ? db.select({ id: t.products.id }).from(t.products).where(and(inArray(t.products.id, ids))) : Promise.resolve([]));
