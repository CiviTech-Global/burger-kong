import { eq } from 'drizzle-orm';
import sharp from 'sharp';
import { afterAll, beforeAll, expect, it } from 'vitest';
import * as t from '../src/server/schema.ts';
import { boot, order } from './harness.ts';

let b: Awaited<ReturnType<typeof boot>>;
beforeAll(async () => { b = await boot(); }); afterAll(() => b.close());
const row = async (token: string) => (await b.db.select().from(t.orders).where(eq(t.orders.token, token)))[0]!;

it('keeps every admin address shut to guests and customers', async () => {
  const guest = b.client(), customer = await b.as('customer'); for (const p of ['orders', 'menu', 'promos', 'reviews', 'settings', 'customers', 'analytics', 'staff', 'audit']) { expect((await guest('GET', `/admin/${p}`)).status, p).toBe(401); expect((await customer('GET', `/admin/${p}`)).status, p).toBe(403); }
});
it('gives each role what it needs', async () => {
  const kitchen = await b.as('kitchen'), desk = await b.as('orders'), manager = await b.as('manager'); const st = async (c: typeof kitchen, p: string) => (await c('GET', `/admin/${p}`)).status;
  expect([await st(kitchen, 'orders'), await st(kitchen, 'customers'), await st(kitchen, 'settings')]).toEqual([200, 403, 403]); expect([await st(desk, 'orders'), await st(desk, 'analytics')]).toEqual([200, 403]); expect([await st(manager, 'settings'), await st(manager, 'staff')]).toEqual([200, 403]); expect((await kitchen('POST', '/admin/products', {})).status).toBe(403);
});
it('hides customers’ details from the kitchen and shows them at the desk', async () => {
  const r = await order(b.client(), { mode: 'delivery', zone: 'near' }), find = async (c: Awaited<ReturnType<typeof b.as>>) => (await c('GET', '/admin/orders')).data.find((o: any) => o.number === r.data.number); expect(await find(await b.as('kitchen'))).toMatchObject({ email: '', phone: '', address: null, token: '' }); expect(await find(await b.as('orders'))).toMatchObject({ email: 'person@example.com', address: { street: '1 High Street' } });
});
it('walks an order through the kitchen, one step at a time', async () => {
  const kitchen = await b.as('kitchen'), desk = await b.as('orders'), c = b.client(), r = await order(c), { id } = await row(r.data.token), go = (who: typeof desk, to: string) => who('POST', `/admin/orders/${id}/status`, { to });
  expect((await go(kitchen, 'ready')).status).toBe(409); for (const s of ['accepted', 'preparing', 'ready']) expect((await go(kitchen, s)).data.status).toBe(s); expect((await go(kitchen, 'completed')).status).toBe(403); expect((await go(desk, 'completed')).data).toMatchObject({ status: 'completed', paymentStatus: 'paid' }); expect((await go(desk, 'cancelled')).status).toBe(409);
  expect((await c('POST', `/orders/${r.data.token}/review`, { rating: 5, body: 'Two hands needed.', name: 'Sam' })).status).toBe(201); expect((await c('POST', `/orders/${r.data.token}/review`, { rating: 1, body: 'x', name: 'y' })).status).toBe(409);
  const boss = await b.as('manager'), [review] = (await boss('GET', '/admin/reviews')).data; expect(review.published).toBe(false); await boss('PUT', `/admin/reviews/${review.id}`, { published: true }); expect((await b.db.select().from(t.reviews))[0]!.published).toBe(true);
});
it('refunds a paid order when staff cancel it, and only cancels if the refund works', async () => {
  const desk = await b.as('orders'), c = b.client(), r = await order(c, { payment: 'online' }), o = await row(r.data.token); b.till.sessions.set(o.checkoutId!, { state: 'paid', paymentId: 'pi_9', orderId: o.id }); await c('GET', `/orders/${r.data.token}`); const go = () => desk('POST', `/admin/orders/${o.id}/status`, { to: 'cancelled', note: 'Out of buns' });
  b.till.down = true; expect((await go()).status).toBe(502); expect((await row(r.data.token)).status).toBe('new'); b.till.down = false; expect((await go()).data).toMatchObject({ status: 'cancelled', paymentStatus: 'refunded' }); expect(b.till.refunds).toContain('pi_9'); expect(b.outbox.at(-1)!.text).toContain('refunded your card');
});
it('turns stock off and on in one tap', async () => {
  const kitchen = await b.as('kitchen'), c = b.client(); await kitchen('PUT', '/admin/products/the-king/stock', { available: false }); expect((await order(c)).status).toBe(409); await kitchen('PUT', '/admin/products/the-king/stock', { available: true }); await kitchen('PUT', '/admin/groups/toppings/stock', { option: 'avocado', available: false }); expect((await c('GET', '/shop')).data.menu.groups.find((g: any) => g.id === 'toppings').options.find((o: any) => o.id === 'avocado').available).toBe(false); expect((await order(c)).status).toBe(201);
});
it('edits the menu, and the price a customer pays follows', async () => {
  const m = await b.as('manager'), menu = (await m('GET', '/admin/menu')).data, { id, photo, kingdom, ...p } = menu.products.find((x: any) => x.id === 'the-original'), body = { ...p, price: 1500, sample: false, photoAlt: photo.alt };
  expect((await m('PUT', `/admin/products/${id}`, body)).status).toBe(200); expect((await m('PUT', `/admin/products/${id}`, { ...body, slug: 'the-king' })).data.error.fields).toHaveProperty('slug'); expect((await m('PUT', `/admin/products/${id}`, { ...body, price: -1 })).status).toBe(422); expect((await m('PUT', `/admin/products/${id}`, { ...body, groups: ['ghost'] })).status).toBe(422);
  const q = (await b.client()('POST', '/quote', { lines: [{ product: id, options: ['single', 'brioche'], slots: {}, qty: 1, note: '' }], mode: 'pickup' })).data; expect(q.totals.subtotal).toBe(1500);
  const made = await m('POST', '/admin/products', { ...body, slug: 'new-thing', name: 'New thing', status: 'hidden' }); expect(made.status).toBe(201); expect((await b.client()('GET', '/shop')).data.menu.products.some((x: any) => x.slug === 'new-thing')).toBe(false); expect((await m('DELETE', `/admin/products/${made.data.id}`)).status).toBe(200);
  expect((await m('DELETE', '/admin/products/the-king')).data.error.message).toContain('King Combo'); expect((await m('DELETE', '/admin/groups/patties')).status).toBe(409); expect((await m('DELETE', '/admin/categories/signature')).status).toBe(409);
});
it('accepts a real photo and nothing else', async () => {
  const m = await b.as('manager'), send = (bytes: Buffer, alt = 'A burger') => { const f = new FormData(); f.set('photo', new File([new Uint8Array(bytes)], 'x.jpg')); f.set('alt', alt); return m('POST', '/admin/products/water/photo', f); };
  const ok = await send(await sharp({ create: { width: 1000, height: 800, channels: 3, background: '#c33' } }).withExif({ IFD0: { Artist: 'secret' } }).jpeg().toBuffer()); expect(ok.status).toBe(201); const got = await b.client()('GET', `/media/${ok.data.src.split('/').at(-1)}-960.webp`); expect(got.headers.get('content-type')).toBe('image/webp'); expect((await sharp(got.data).metadata()).exif).toBeUndefined();
  expect((await send(Buffer.from('<svg onload=alert(1)>'))).status).toBe(422); expect((await send(Buffer.alloc(10), '')).status).toBe(422); expect((await b.client()('GET', '/media/..%2f..%2fpackage.json')).status).toBe(404);
});
it('won’t open for orders without hours or a way to pay', async () => {
  const m = await b.as('manager'), { settings } = (await m('GET', '/admin/settings')).data; expect((await m('PUT', '/admin/settings', { ...settings, hours: [[], [], [], [], [], [], []] })).status).toBe(422); expect((await m('PUT', '/admin/settings', { ...settings, ordering: { ...settings.ordering, payOnHandover: false, payOnline: false } })).status).toBe(422); expect((await m('PUT', '/admin/settings', { ...settings, timeZone: 'Mars/Base' })).data.error.fields).toHaveProperty('timeZone'); expect((await m('PUT', '/admin/settings', settings)).status).toBe(200);
});
it('counts sales without cancelled orders', async () => { const m = await b.as('manager'), before = (await m('GET', '/admin/analytics')).data, c = b.client(); await order(c); const x = await order(c); await c('POST', `/orders/${x.data.token}/cancel`); const after = (await m('GET', '/admin/analytics')).data; expect(after.orders - before.orders).toBe(1); expect(after.sales - before.sales).toBe(1393); expect(after.cancelled - before.cancelled).toBe(1); });
it('lets the owner manage staff but not lock themselves out', async () => {
  const owner = b.client(); expect((await owner('POST', '/auth/login', { email: 'owner@example.com', password: 'a long password' })).status).toBe(200); const made = await owner('POST', '/admin/staff', { name: 'Cook', email: 'cook@example.com', password: 'a decent password', role: 'kitchen' }); expect(made.status).toBe(201);
  const cook = b.client(); await cook('POST', '/auth/login', { email: 'cook@example.com', password: 'a decent password' }); expect((await cook('GET', '/admin/orders')).status).toBe(200); await owner('PATCH', `/admin/staff/${made.data.id}`, { active: false }); expect((await cook('GET', '/admin/orders')).status).toBe(401);
  const self = (await owner('GET', '/admin/staff')).data.find((u: any) => u.role === 'owner'); expect((await owner('PATCH', `/admin/staff/${self.id}`, { active: false })).status).toBe(409); expect((await owner('GET', '/admin/audit')).data[0].action).toBe('Suspended staff');
});
