import { sql } from 'drizzle-orm';
import { boolean, check, date, index, integer, jsonb, pgTable, serial, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import type { Allergen, Diet, Kingdom, Mode, OrderStatus, PaymentMethod, PaymentStatus, ProductStatus, PromoKind, Role } from '../lib/options.ts';
import type { Address, AppliedOffer, Fact, LineInput, Nutrition, Option, Photo, PricedLine, Settings, Slot, Totals } from '../lib/types.ts';

const id = () => uuid().primaryKey().defaultRandom();
const key = () => text().primaryKey().$defaultFn(() => crypto.randomUUID());
const at = () => timestamp({ withTimezone: true });
const now = () => at().notNull().defaultNow();
const position = () => integer().notNull().default(0);

// People
export const users = pgTable('users', {
  id: id(), email: text().notNull().unique(), name: text().notNull(), phone: text().notNull().default(''), passwordHash: text().notNull(), role: text().$type<Role>().notNull().default('customer'), active: boolean().notNull().default(true),
  birthday: date({ mode: 'string' }), news: boolean().notNull().default(false), referral: text().notNull().unique(), referredBy: uuid(), createdAt: now(),
});
export const sessions = pgTable('sessions', { tokenHash: text().primaryKey(), userId: uuid().notNull().references(() => users.id, { onDelete: 'cascade' }), expiresAt: at().notNull() }, (t) => [index().on(t.userId)]);
export const resets = pgTable('resets', { tokenHash: text().primaryKey(), userId: uuid().notNull().references(() => users.id, { onDelete: 'cascade' }), expiresAt: at().notNull() });
export const addresses = pgTable('addresses', { id: id(), userId: uuid().notNull().references(() => users.id, { onDelete: 'cascade' }), label: text().notNull(), zone: text().notNull().default(''), street: text().notNull(), unit: text().notNull().default(''), city: text().notNull(), postcode: text().notNull().default(''), instructions: text().notNull().default('') }, (t) => [index().on(t.userId)]);
/** Every change to a points balance. The balance is always their sum, and `reason` is unique per person so nothing counts twice. */
export const points = pgTable('points', { id: id(), userId: uuid().notNull().references(() => users.id, { onDelete: 'cascade' }), amount: integer().notNull(), reason: text().notNull(), label: text().notNull(), createdAt: now() }, (t) => [uniqueIndex().on(t.userId, t.reason)]);

// Menu
export const categories = pgTable('categories', { id: key(), slug: text().notNull().unique(), kingdom: text().$type<Kingdom>().notNull(), name: text().notNull(), blurb: text().notNull().default(''), position: position() });
export const groups = pgTable('groups', { id: key(), name: text().notNull(), hint: text().notNull().default(''), min: integer().notNull().default(0), max: integer().notNull().default(1), options: jsonb().$type<Option[]>().notNull().default([]), position: position() });
export const products = pgTable('products', {
  id: key(), slug: text().notNull().unique(), name: text().notNull(), tagline: text().notNull().default(''), description: text().notNull().default(''), categoryId: text().notNull().references(() => categories.id, { onDelete: 'restrict' }), price: integer().notNull(),
  photo: jsonb().$type<Photo>(), ingredients: jsonb().$type<string[]>().notNull().default([]), allergens: jsonb().$type<Allergen[]>().notNull().default([]), diets: jsonb().$type<Diet[]>().notNull().default([]), facts: jsonb().$type<Fact[]>().notNull().default([]), nutrition: jsonb().$type<Nutrition>(),
  status: text().$type<ProductStatus>().notNull().default('available'), bestseller: boolean().notNull().default(false), signature: boolean().notNull().default(false), limitedUntil: date({ mode: 'string' }),
  groups: jsonb().$type<string[]>().notNull().default([]), slots: jsonb().$type<Slot[]>().notNull().default([]), pairs: jsonb().$type<string[]>().notNull().default([]), position: position(), sample: boolean().notNull().default(false), updatedAt: now(),
}, (t) => [index().on(t.categoryId), check('product_price', sql`${t.price} >= 0`)]);

// Selling
export const promos = pgTable('promos', {
  id: key(), name: text().notNull(), blurb: text().notNull().default(''), code: text().unique(), kind: text().$type<PromoKind>().notNull(), value: integer().notNull().default(0), minimum: integer().notNull().default(0),
  kingdoms: jsonb().$type<Kingdom[]>().notNull().default([]), feasts: boolean().notNull().default(false), modes: jsonb().$type<Mode[]>().notNull().default([]), days: jsonb().$type<number[]>().notNull().default([]),
  startsAt: at(), endsAt: at(), maxUses: integer(), perCustomer: integer(), firstOrder: boolean().notNull().default(false), active: boolean().notNull().default(true), featured: boolean().notNull().default(false), createdAt: now(),
});
export const zones = pgTable('zones', { id: key(), name: text().notNull(), fee: integer().notNull().default(0), minimum: integer().notNull().default(0), freeOver: integer(), postcodes: jsonb().$type<string[]>().notNull().default([]), minutes: integer().notNull().default(30), active: boolean().notNull().default(true), position: position() });
export const orders = pgTable('orders', {
  id: id(), number: serial().notNull(), token: text().notNull().unique(), /** Made by the browser, so pressing the button twice makes one order. */ requestKey: text().notNull().unique(),
  status: text().$type<OrderStatus>().notNull(), mode: text().$type<Mode>().notNull(), asap: boolean().notNull(), dueAt: at().notNull(), userId: uuid().references(() => users.id, { onDelete: 'set null' }),
  name: text().notNull(), email: text().notNull(), phone: text().notNull(), address: jsonb().$type<Address>(), zoneId: text(), zone: text(), note: text().notNull().default(''),
  input: jsonb().$type<LineInput[]>().notNull(), lines: jsonb().$type<PricedLine[]>().notNull(), offer: jsonb().$type<AppliedOffer>(), promoId: text(), totals: jsonb().$type<Totals>().notNull(), total: integer().notNull(), earns: integer().notNull().default(0), currency: text().notNull(),
  payment: text().$type<PaymentMethod>().notNull(), paymentStatus: text().$type<PaymentStatus>().notNull().default('unpaid'), checkoutId: text(), paymentId: text(), favorite: boolean().notNull().default(false), createdAt: now(), updatedAt: now(),
}, (t) => [index().on(t.status, t.dueAt), index().on(t.userId), index().on(t.createdAt), index().on(t.promoId), index().on(t.checkoutId), check('order_total', sql`${t.total} >= 0`)]);
export const orderEvents = pgTable('order_events', { id: id(), orderId: uuid().notNull().references(() => orders.id, { onDelete: 'cascade' }), status: text().$type<OrderStatus>().notNull(), actor: text().notNull(), note: text().notNull().default(''), createdAt: now() }, (t) => [index().on(t.orderId, t.createdAt)]);
export const reviews = pgTable('reviews', { id: id(), orderId: uuid().notNull().unique().references(() => orders.id, { onDelete: 'cascade' }), name: text().notNull(), rating: integer().notNull(), body: text().notNull(), published: boolean().notNull().default(false), createdAt: now() }, (t) => [check('rating_range', sql`${t.rating} between 1 and 5`)]);

export const settings = pgTable('settings', { key: text().primaryKey(), value: jsonb().$type<Partial<Settings>>().notNull() });
export const audit = pgTable('audit', { id: id(), actor: text().notNull(), action: text().notNull(), subject: text().notNull(), createdAt: now() }, (t) => [index().on(t.createdAt)]);
