import { and, asc, count, desc, eq, gte, inArray, lt, ne, or, sql, sum } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { addDays, localParts, toInstant } from '../../lib/hours.ts';
import { can, OPEN_STATUSES, ORDER_STATUS, ROLES } from '../../lib/options.ts';
import { categoryInput, groupInput, productInput, promoInput, settingsInput, staffInput, zoneInput } from '../../lib/schemas.ts';
import type { StaffOrder } from '../../lib/types.ts';
import { allow, body, fail, me, pgCode, staff, uuidParam, type App, type Ctx } from '../http.ts';
import { removePhoto, storePhoto } from '../media.ts';
import { changeStatus, sweep, view } from '../orders.ts';
import * as t from '../schema.ts';
import { hashPassword, referralCode } from '../security.ts';
import { productsIn, readMenu, readSettings, toPromo } from '../shop.ts';

const note = (c: Ctx, action: string, subject: string) => c.get('s').db.insert(t.audit).values({ actor: me(c).email, action, subject });
const idOf = (c: Ctx) => c.req.param('id') ?? '';
/** Turns the database's refusals into messages a person can act on. */
async function saving<T>(run: () => Promise<T>, taken: Record<string, string>): Promise<T> {
  try { return await run(); } catch (e) { const code = pgCode(e); if (code === '23505') fail(409, 'taken', Object.values(taken)[0]!, { fields: taken }); if (code === '23503' || code === '23001') fail(409, 'in_use', 'Something else still uses this. Move or remove that first.'); throw e; }
}
async function staffOrders(c: Ctx, rows: (typeof t.orders.$inferSelect)[]) {
  const full = can(me(c).role, 'orders'), seen = await view(c.get('s').db, rows);
  // The kitchen cooks; it doesn't need to know where anyone lives.
  return seen.map((o, i): StaffOrder => ({ ...o, token: full ? o.token : '', email: full ? rows[i]!.email : '', phone: full ? rows[i]!.phone : '', address: full ? o.address : null }));
}

export function adminRoutes() {
  return new Hono<App>()
    // Orders
    .get('/orders', async (c) => {
      allow(c, 'kitchen'); const { db } = c.get('s'), s = await readSettings(db);
      await sweep(c.get('s'));
      const q = z.object({ status: z.enum(ORDER_STATUS).optional(), date: z.iso.date().optional(), q: z.string().trim().max(60).default('') }).safeParse(c.req.query()); if (!q.success) fail(400, 'bad_filter', 'That filter isn’t valid.');
      const { status, date, q: find } = q.data;
      if (!status && !date && !find) return c.json(await staffOrders(c, await db.select().from(t.orders).where(inArray(t.orders.status, OPEN_STATUSES)).orderBy(asc(t.orders.dueAt)).limit(200)));
      const like = `%${find.replace(/[\\%_]/g, '\\$&')}%`;
      return c.json(await staffOrders(c, await db.select().from(t.orders).where(and(
        status ? eq(t.orders.status, status) : undefined, date ? and(gte(t.orders.dueAt, toInstant(date, '00:00', s.timeZone)), lt(t.orders.dueAt, toInstant(addDays(date, 1), '00:00', s.timeZone))) : undefined,
        find ? or(sql`${t.orders.number}::text = ${find}`, ...(can(me(c).role, 'orders') ? [sql`${t.orders.name} ilike ${like}`, sql`${t.orders.email} ilike ${like}`, sql`${t.orders.phone} ilike ${like}`] : [])) : undefined,
      )).orderBy(desc(t.orders.dueAt)).limit(100)));
    })
    .post('/orders/:id/status', async (c) => {
      allow(c, 'kitchen'); const b = await body(c, z.object({ to: z.enum(ORDER_STATUS).exclude(['awaiting_payment', 'new']), note: z.string().trim().max(200).default('') }));
      if (['cancelled', 'on_the_way', 'completed'].includes(b.to)) allow(c, 'orders');
      const u = me(c), r = await changeStatus(c.get('s'), uuidParam(c), b.to, u.email, b.note);
      if (b.to === 'cancelled') await note(c, 'Cancelled order', String(r.number));
      return c.json((await staffOrders(c, [r]))[0]);
    })
    // Stock: the quick switch the kitchen needs in the middle of a rush
    .put('/products/:id/stock', async (c) => {
      allow(c, 'stock'); const b = await body(c, z.object({ available: z.boolean() })), [p] = await c.get('s').db.update(t.products).set({ status: b.available ? 'available' : 'sold_out' }).where(and(eq(t.products.id, idOf(c)), ne(t.products.status, 'hidden'))).returning();
      if (!p) fail(404, 'not_found', 'Not found.'); await note(c, b.available ? 'Back in stock' : 'Sold out', p.name); return c.json({ ok: true });
    })
    .put('/groups/:id/stock', async (c) => {
      allow(c, 'stock'); const b = await body(c, z.object({ option: z.string().max(80), available: z.boolean() })), { db } = c.get('s');
      await db.transaction(async (tx) => { const [g] = await tx.select().from(t.groups).where(eq(t.groups.id, idOf(c))).for('update'); if (!g?.options.some((o) => o.id === b.option)) fail(404, 'not_found', 'Not found.'); await tx.update(t.groups).set({ options: g.options.map((o) => (o.id === b.option ? { ...o, available: b.available } : o)) }).where(eq(t.groups.id, g.id)); });
      return c.json({ ok: true });
    })
    // Menu
    .get('/menu', async (c) => { staff(c); return c.json(await readMenu(c.get('s').db, true)); })
    .post('/categories', async (c) => { allow(c, 'menu'); const b = await body(c, categoryInput), [r] = await saving(() => c.get('s').db.insert(t.categories).values(b).returning(), { slug: 'Another category uses this address' }); await note(c, 'Added category', b.name); return c.json(r, 201); })
    .put('/categories/:id', async (c) => { allow(c, 'menu'); const b = await body(c, categoryInput), [r] = await saving(() => c.get('s').db.update(t.categories).set(b).where(eq(t.categories.id, idOf(c))).returning(), { slug: 'Another category uses this address' }); if (!r) fail(404, 'not_found', 'Not found.'); await note(c, 'Changed category', b.name); return c.json(r); })
    .delete('/categories/:id', async (c) => { allow(c, 'menu'); const [r] = await saving(() => c.get('s').db.delete(t.categories).where(eq(t.categories.id, idOf(c))).returning(), {}); if (r) await note(c, 'Removed category', r.name); return c.json({ ok: true }); })
    .post('/groups', async (c) => { allow(c, 'menu'); const b = await body(c, groupInput), [r] = await c.get('s').db.insert(t.groups).values(b).returning(); await note(c, 'Added choice', b.name); return c.json(r, 201); })
    .put('/groups/:id', async (c) => { allow(c, 'menu'); const b = await body(c, groupInput), [r] = await c.get('s').db.update(t.groups).set(b).where(eq(t.groups.id, idOf(c))).returning(); if (!r) fail(404, 'not_found', 'Not found.'); await note(c, 'Changed choice', b.name); return c.json(r); })
    .delete('/groups/:id', async (c) => {
      allow(c, 'menu'); const { db } = c.get('s'), id = idOf(c), used = await db.select({ name: t.products.name }).from(t.products).where(sql`${t.products.groups} ? ${id}`).limit(3);
      if (used.length) fail(409, 'in_use', `${used.map((u) => u.name).join(', ')} still use${used.length === 1 ? 's' : ''} this choice.`);
      const [r] = await db.delete(t.groups).where(eq(t.groups.id, id)).returning(); if (r) await note(c, 'Removed choice', r.name); return c.json({ ok: true });
    })
    .post('/products', async (c) => { allow(c, 'menu'); return c.json(await saveProduct(c, null), 201); })
    .put('/products/:id', async (c) => { allow(c, 'menu'); return c.json(await saveProduct(c, idOf(c))); })
    .delete('/products/:id', async (c) => {
      allow(c, 'menu'); const { db, env } = c.get('s'), id = idOf(c), used = await db.select({ name: t.products.name }).from(t.products).where(sql`exists (select 1 from jsonb_array_elements(${t.products.slots}) s, jsonb_array_elements(s->'choices') x where x->>'product' = ${id})`).limit(3);
      if (used.length) fail(409, 'in_use', `It’s part of ${used.map((u) => u.name).join(', ')}. Take it out of there first, or hide it instead.`);
      const [r] = await db.delete(t.products).where(eq(t.products.id, id)).returning(); if (r) { await removePhoto(env.MEDIA_DIR, r.photo?.src); await note(c, 'Removed product', r.name); } return c.json({ ok: true });
    })
    .post('/products/:id/photo', async (c) => {
      allow(c, 'menu'); const { db, env } = c.get('s'), id = idOf(c), [p] = await db.select().from(t.products).where(eq(t.products.id, id)); if (!p) fail(404, 'not_found', 'Not found.');
      const form = await c.req.formData().catch(() => fail(400, 'bad_form', 'Choose a photo.')), file = form.get('photo'), alt = String(form.get('alt') ?? '').trim().slice(0, 200);
      if (!(file instanceof File)) fail(400, 'bad_form', 'Choose a photo.'); if (!alt) fail(422, 'invalid', 'Describe the photo for people who can’t see it.', { fields: { photoAlt: 'Describe the photo' } });
      const photo = await storePhoto(env.MEDIA_DIR, Buffer.from(await file.arrayBuffer()), alt);
      await db.update(t.products).set({ photo, updatedAt: new Date() }).where(eq(t.products.id, id)); await removePhoto(env.MEDIA_DIR, p.photo?.src); await note(c, 'New photo', p.name); return c.json(photo, 201);
    })
    // Promotions
    .get('/promos', async (c) => { allow(c, 'promotions'); const { db } = c.get('s'), [rows, used] = await Promise.all([db.select().from(t.promos).orderBy(desc(t.promos.createdAt)), db.select({ id: t.orders.promoId, n: count() }).from(t.orders).where(ne(t.orders.status, 'cancelled')).groupBy(t.orders.promoId)]); return c.json(rows.map((r) => ({ ...toPromo(r), used: used.find((u) => u.id === r.id)?.n ?? 0 }))); })
    .post('/promos', async (c) => { allow(c, 'promotions'); const b = await body(c, promoInput), [r] = await saving(() => c.get('s').db.insert(t.promos).values(dated(b)).returning(), { code: 'Another promotion uses this code' }); await note(c, 'Added promotion', b.name); return c.json(toPromo(r!), 201); })
    .put('/promos/:id', async (c) => { allow(c, 'promotions'); const b = await body(c, promoInput), [r] = await saving(() => c.get('s').db.update(t.promos).set(dated(b)).where(eq(t.promos.id, idOf(c))).returning(), { code: 'Another promotion uses this code' }); if (!r) fail(404, 'not_found', 'Not found.'); await note(c, 'Changed promotion', b.name); return c.json(toPromo(r)); })
    .delete('/promos/:id', async (c) => { allow(c, 'promotions'); const [r] = await c.get('s').db.delete(t.promos).where(eq(t.promos.id, idOf(c))).returning(); if (r) await note(c, 'Removed promotion', r.name); return c.json({ ok: true }); })
    // Reviews
    .get('/reviews', async (c) => { allow(c, 'reviews'); return c.json((await c.get('s').db.select({ r: t.reviews, number: t.orders.number }).from(t.reviews).innerJoin(t.orders, eq(t.orders.id, t.reviews.orderId)).orderBy(desc(t.reviews.createdAt)).limit(200)).map(({ r, number }) => ({ ...r, number }))); })
    .put('/reviews/:id', async (c) => { allow(c, 'reviews'); const b = await body(c, z.object({ published: z.boolean() })), [r] = await c.get('s').db.update(t.reviews).set(b).where(eq(t.reviews.id, uuidParam(c))).returning(); if (!r) fail(404, 'not_found', 'Not found.'); await note(c, b.published ? 'Published review' : 'Hid review', r.name); return c.json({ ok: true }); })
    // Settings
    .get('/settings', async (c) => { allow(c, 'settings'); const { db, pay, mail } = c.get('s'); return c.json({ settings: await readSettings(db), zones: await db.select().from(t.zones).orderBy(asc(t.zones.position), asc(t.zones.name)), cards: !!pay, emails: !!mail }); })
    .put('/settings', async (c) => {
      allow(c, 'settings'); const b = await body(c, settingsInput), { db, pay } = c.get('s');
      if (b.ordering.on) {
        if (!b.ordering.pickup && !b.ordering.delivery) fail(422, 'invalid', 'Offer pickup, delivery or both before switching ordering on.');
        if (!b.ordering.payOnHandover && !(b.ordering.payOnline && pay)) fail(422, 'invalid', 'Offer at least one way to pay before switching ordering on.');
        if (!b.hours.some((d) => d.length)) fail(422, 'invalid', 'Set your opening hours before switching ordering on.');
      }
      await db.insert(t.settings).values({ key: 'shop', value: b }).onConflictDoUpdate({ target: t.settings.key, set: { value: b } }); await note(c, 'Changed settings', b.ordering.on ? 'Ordering on' : 'Ordering off'); return c.json(await readSettings(db));
    })
    .post('/zones', async (c) => { allow(c, 'settings'); const b = await body(c, zoneInput), [r] = await c.get('s').db.insert(t.zones).values(b).returning(); await note(c, 'Added delivery area', b.name); return c.json(r, 201); })
    .put('/zones/:id', async (c) => { allow(c, 'settings'); const b = await body(c, zoneInput), [r] = await c.get('s').db.update(t.zones).set(b).where(eq(t.zones.id, idOf(c))).returning(); if (!r) fail(404, 'not_found', 'Not found.'); await note(c, 'Changed delivery area', b.name); return c.json(r); })
    .delete('/zones/:id', async (c) => { allow(c, 'settings'); const [r] = await c.get('s').db.delete(t.zones).where(eq(t.zones.id, idOf(c))).returning(); if (r) await note(c, 'Removed delivery area', r.name); return c.json({ ok: true }); })
    // Customers: what is needed to help someone, and nothing more
    .get('/customers', async (c) => {
      allow(c, 'customers'); const { db } = c.get('s'), find = (c.req.query('q') ?? '').trim().slice(0, 60), like = `%${find.replace(/[\\%_]/g, '\\$&')}%`;
      const people = await db.select({ id: t.users.id, name: t.users.name, email: t.users.email, phone: t.users.phone, news: t.users.news, createdAt: t.users.createdAt }).from(t.users).where(and(eq(t.users.role, 'customer'), find ? or(sql`${t.users.name} ilike ${like}`, sql`${t.users.email} ilike ${like}`) : undefined)).orderBy(desc(t.users.createdAt)).limit(100), ids = people.map((p) => p.id);
      if (!ids.length) return c.json([]);
      const [spent, pts] = await Promise.all([db.select({ id: t.orders.userId, n: count(), total: sum(t.orders.total) }).from(t.orders).where(and(inArray(t.orders.userId, ids), eq(t.orders.status, 'completed'))).groupBy(t.orders.userId), db.select({ id: t.points.userId, n: sum(t.points.amount) }).from(t.points).where(inArray(t.points.userId, ids)).groupBy(t.points.userId)]);
      return c.json(people.map((p) => { const s = spent.find((x) => x.id === p.id); return { ...p, orders: s?.n ?? 0, spent: Number(s?.total ?? 0), points: Number(pts.find((x) => x.id === p.id)?.n ?? 0) }; }));
    })
    .post('/customers/:id/points', async (c) => {
      allow(c, 'customers'); const b = await body(c, z.object({ amount: z.number().int().min(-100000).max(100000).refine((n) => n !== 0, 'Enter a number of points'), label: z.string().trim().min(1, 'Say why').max(100) })), id = uuidParam(c), { db } = c.get('s');
      const [u] = await db.select({ email: t.users.email }).from(t.users).where(and(eq(t.users.id, id), eq(t.users.role, 'customer'))); if (!u) fail(404, 'not_found', 'Not found.');
      await db.insert(t.points).values({ userId: id, amount: b.amount, label: b.label, reason: `staff:${crypto.randomUUID()}` }); await note(c, `Points ${b.amount > 0 ? '+' : ''}${b.amount}`, u.email); return c.json({ ok: true }, 201);
    })
    // Figures
    .get('/analytics', async (c) => {
      allow(c, 'analytics'); const { db } = c.get('s'), s = await readSettings(db), days = Math.min(90, Math.max(7, Number(c.req.query('days')) || 30)), today = localParts(new Date(), s.timeZone).date, first = addDays(today, 1 - days);
      const rows = await db.select({ total: t.orders.total, totals: t.orders.totals, status: t.orders.status, mode: t.orders.mode, createdAt: t.orders.createdAt, lines: t.orders.lines, email: t.orders.email }).from(t.orders).where(and(gte(t.orders.createdAt, toInstant(first, '00:00', s.timeZone)), ne(t.orders.status, 'awaiting_payment'))), sold = rows.filter((r) => r.status !== 'cancelled');
      const byDay = new Map(Array.from({ length: days }, (_, i) => [addDays(first, i), { sales: 0, orders: 0 }])), hours = Array.from({ length: 24 }, () => 0), items = new Map<string, { name: string; qty: number; sales: number }>();
      for (const r of sold) {
        const l = localParts(r.createdAt, s.timeZone), d = byDay.get(l.date); if (d) { d.sales += r.total; d.orders++; } hours[Number(l.time.slice(0, 2))]!++;
        for (const x of r.lines) { const i = items.get(x.product) ?? { name: x.name, qty: 0, sales: 0 }; i.qty += x.qty; i.sales += x.total; items.set(x.product, i); }
      }
      const sales = sold.reduce((n, r) => n + r.total, 0);
      return c.json({ days: [...byDay].map(([date, v]) => ({ date, ...v })), hours, items: [...items.values()].sort((a, b) => b.qty - a.qty).slice(0, 10), sales, orders: sold.length, average: sold.length ? Math.round(sales / sold.length) : 0, cancelled: rows.length - sold.length, delivery: sold.filter((r) => r.mode === 'delivery').length, discounts: sold.reduce((n, r) => n + r.totals.discount, 0), customers: new Set(sold.map((r) => r.email)).size });
    })
    // Staff
    .get('/staff', async (c) => { allow(c, 'staff'); return c.json(await c.get('s').db.select({ id: t.users.id, name: t.users.name, email: t.users.email, role: t.users.role, active: t.users.active }).from(t.users).where(ne(t.users.role, 'customer')).orderBy(asc(t.users.name))); })
    .post('/staff', async (c) => { allow(c, 'staff'); const b = await body(c, staffInput), [u] = await c.get('s').db.insert(t.users).values({ name: b.name, email: b.email, role: b.role, referral: referralCode(), passwordHash: await hashPassword(b.password) }).onConflictDoNothing().returning({ id: t.users.id }); if (!u) fail(409, 'taken', 'Someone already uses this email.', { fields: { email: 'Already in use' } }); await note(c, `Added staff (${b.role})`, b.email); return c.json(u, 201); })
    .patch('/staff/:id', async (c) => {
      const u = allow(c, 'staff'), id = uuidParam(c), b = await body(c, z.object({ role: z.enum(ROLES).exclude(['customer']).optional(), active: z.boolean().optional() })); if (id === u.id) fail(409, 'self', 'You can’t change your own access.');
      const { db } = c.get('s'), [r] = await db.update(t.users).set(b).where(and(eq(t.users.id, id), ne(t.users.role, 'customer'))).returning(); if (!r) fail(404, 'not_found', 'Not found.');
      if (b.active === false) await db.delete(t.sessions).where(eq(t.sessions.userId, id)); await note(c, b.active === false ? 'Suspended staff' : 'Changed staff', r.email); return c.json({ ok: true });
    })
    .get('/audit', async (c) => { allow(c, 'staff'); return c.json(await c.get('s').db.select().from(t.audit).orderBy(desc(t.audit.createdAt)).limit(100)); });
}
const dated = (b: z.infer<typeof promoInput>) => ({ ...b, startsAt: b.startsAt ? new Date(b.startsAt) : null, endsAt: b.endsAt ? new Date(b.endsAt) : null });

async function saveProduct(c: Ctx, id: string | null) {
  const { db } = c.get('s'), { category, photoAlt, ...b } = await body(c, productInput);
  // References live in JSON, so the database can't check them. This does.
  const [cat] = await db.select().from(t.categories).where(eq(t.categories.id, category)); if (!cat) fail(422, 'invalid', 'Choose a category.', { fields: { category: 'Choose a category' } });
  const known = b.groups.length ? await db.select({ id: t.groups.id }).from(t.groups).where(inArray(t.groups.id, b.groups)) : []; if (known.length !== new Set(b.groups).size) fail(422, 'invalid', 'One of the choices no longer exists.', { fields: { groups: 'Choose again' } });
  const refs = [...new Set([...b.pairs, ...b.slots.flatMap((s) => s.choices.map((x) => x.product))])]; if (refs.includes(id ?? '')) fail(422, 'invalid', 'A product can’t be part of itself.'); if ((await productsIn(db, refs)).length !== refs.length) fail(422, 'invalid', 'One of the linked products no longer exists.', { fields: { slots: 'Choose again' } });
  const taken = { slug: 'Another product uses this address' };
  if (!id) { const [r] = await saving(() => db.insert(t.products).values({ ...b, categoryId: category }).returning(), taken); await note(c, 'Added product', b.name); return r; }
  const [old] = await db.select().from(t.products).where(eq(t.products.id, id)); if (!old) fail(404, 'not_found', 'Not found.');
  const [r] = await saving(() => db.update(t.products).set({ ...b, categoryId: category, photo: old.photo && photoAlt ? { ...old.photo, alt: photoAlt } : old.photo, updatedAt: new Date() }).where(eq(t.products.id, id)).returning(), taken);
  await note(c, old.price !== b.price ? `Changed product and price (${old.price} to ${b.price})` : 'Changed product', b.name); return r;
}
