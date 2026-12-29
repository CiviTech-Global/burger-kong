import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, expect, it } from 'vitest';
import * as t from '../src/server/schema.ts';
import { sweep } from '../src/server/orders.ts';
import { basket, boot, FRIES, KING, order } from './harness.ts';

let b: Awaited<ReturnType<typeof boot>>;
beforeAll(async () => { b = await boot(); }); afterAll(() => b.close());
const row = async (token: string) => (await b.db.select().from(t.orders).where(eq(t.orders.token, token)))[0]!;

it('takes a guest order, emails both sides and lets the guest follow it', async () => {
  const c = b.client(), r = await order(c, { lines: [{ ...KING, options: ['double', 'brioche', 'bacon'], note: 'No pickles' }, FRIES] }); expect(r.status).toBe(201); expect(r.data.payUrl).toBeNull();
  const seen = (await c('GET', `/orders/${r.data.token}`)).data; expect(seen).toMatchObject({ status: 'new', mode: 'pickup', asap: true, totals: { subtotal: 1290 + 350 + 220 + 390, tax: 180, total: 2430 } }); expect(seen.phone).toBeUndefined();
  const mails = b.outbox.filter((m) => m.subject.includes(String(r.data.number))); expect(mails.map((m) => m.to).sort()).toEqual(['kitchen@example.com', 'person@example.com']); expect(mails[0]!.text).toContain('No pickles');
});
it('never trusts the browser’s total, and says what changed', async () => { const r = await order(b.client(), {}, 1); expect(r.status).toBe(409); expect(r.data.error.code).toBe('changed'); expect(r.data.error.quote.totals.total).toBe(1393); });
it('refuses a sold-out item', async () => { await b.db.update(t.products).set({ status: 'sold_out' }).where(eq(t.products.id, 'sundae')); const r = await order(b.client(), { lines: [{ product: 'sundae', options: [], slots: {}, qty: 1, note: '' }] }); expect([r.status, r.data.error.code]).toEqual([409, 'problems']); });
it('makes one order from a double tap', async () => {
  const c = b.client(), q = (await c('POST', '/quote', basket())).data, body = { ...basket(), requestKey: crypto.randomUUID(), name: 'A', email: 'twice@example.com', phone: '5550100000', at: null, note: '', payment: 'handover', expected: q.totals.total }; const [x, y] = await Promise.all([c('POST', '/orders', body), c('POST', '/orders', body)]);
  const again = await c('POST', '/orders', body); expect(again.data.number).toBeDefined(); expect(new Set([x, y, again].filter((r) => r.status === 201).map((r) => r.data.number)).size).toBe(1); expect(await b.db.select().from(t.orders).where(eq(t.orders.email, 'twice@example.com'))).toHaveLength(1);
  expect((await b.client()('POST', '/orders', { ...body, email: 'thief@example.com' })).data.token).toBeUndefined();
});
it('checks delivery: area, postcode, minimum and address', async () => {
  await b.db.update(t.zones).set({ postcodes: ['123'] }).where(eq(t.zones.id, 'near')); const c = b.client(), ok = await order(c, { mode: 'delivery', zone: 'near' }); expect(ok.status).toBe(201); expect(await row(ok.data.token)).toMatchObject({ zone: 'Close by (sample area)', address: { street: '1 High Street' } });
  const out = await order(c, { mode: 'delivery', zone: 'near', address: { street: '1 High Street', city: 'Town', postcode: '99999' } }); expect(out.data.error.fields).toHaveProperty(['address.postcode']);
  expect((await order(c, { mode: 'delivery', zone: 'far' })).data.error.message).toContain('starts at'); expect((await order(c, { mode: 'delivery', zone: null })).status).toBe(422); expect((await order(c, { mode: 'delivery', zone: 'near', address: null })).status).toBe(422);
});
it('stops when ordering is switched off or closed', async () => {
  await b.settings((s) => { s.ordering.on = false; s.ordering.message = 'Back on Monday.'; }); expect((await order(b.client())).data.error.message).toBe('Back on Monday.');
  await b.settings((s) => { s.ordering.on = true; s.closures = [new Date().toISOString().slice(0, 10), new Date(Date.now() - 864e5).toISOString().slice(0, 10)]; }); expect((await order(b.client())).data.error.code).toBe('time'); await b.settings((s) => { s.closures = []; });
});
it('fills a time slot only up to its limit, even at the same instant', async () => {
  await b.settings((s) => { s.ordering.perSlot = 2; }); const c = b.client(), at = (await c('POST', '/quote', basket())).data.times.days[1].slots[5].at, rs = await Promise.all([1, 2, 3, 4].map(() => order(b.client(), { at })));
  expect(rs.filter((r) => r.status === 201)).toHaveLength(2); expect(rs.find((r) => r.status !== 201)!.data.error.code).toBe('time'); await b.settings((s) => { s.ordering.perSlot = 500; });
});
it('holds codes to one use per person, first orders and a total limit', async () => {
  const c = b.client(), email = 'code@example.com', first = await order(c, { code: 'FIRSTBITE', email }); expect(first.status).toBe(201); expect((await row(first.data.token)).totals.discount).toBe(194); expect((await order(c, { code: 'FIRSTBITE', email })).data.error.message).toContain('already been used');
  expect((await order(c, { code: 'NOPE' })).data.error.message).toContain('don’t know');
  await b.db.insert(t.promos).values({ name: 'One only', code: 'ONEONLY', kind: 'percent', value: 50, maxUses: 1 }); const rs = await Promise.all(['a', 'b', 'c'].map((n) => order(b.client(), { code: 'ONEONLY', email: `${n}@example.com` }))); expect(rs.filter((r) => r.status === 201)).toHaveLength(1);
});
it('takes a card payment only when the provider confirms it', async () => {
  const c = b.client(), r = await order(c, { payment: 'online' }); expect(r.data.payUrl).toContain('https://pay.test/'); const o = await row(r.data.token), id = o.checkoutId!; expect(o.status).toBe('awaiting_payment'); expect(b.outbox.some((m) => m.subject.includes(String(o.number)))).toBe(false);
  const session = { id, object: 'checkout.session', client_reference_id: o.id, payment_intent: 'pi_1', payment_status: 'paid', status: 'complete' };
  expect((await b.webhook('checkout.session.completed', session, 'whsec_wrong')).status).toBe(400); expect((await row(r.data.token)).status).toBe('awaiting_payment');
  await Promise.all([b.webhook('checkout.session.completed', session), b.webhook('checkout.session.completed', session)]); expect(await row(r.data.token)).toMatchObject({ status: 'new', paymentStatus: 'paid', paymentId: 'pi_1' }); expect(b.outbox.filter((m) => m.subject === `We have your order ${o.number}`)).toHaveLength(1);
});
it('confirms on return even if the webhook never came', async () => { const c = b.client(), r = await order(c, { payment: 'online' }), o = await row(r.data.token); b.till.sessions.set(o.checkoutId!, { state: 'paid', paymentId: 'pi_2', orderId: o.id }); expect((await c('GET', `/orders/${r.data.token}`)).data).toMatchObject({ status: 'new', paymentStatus: 'paid' }); });
it('cancels an abandoned payment, and refunds one that arrives after that', async () => {
  const c = b.client(), r = await order(c, { payment: 'online' }), o = await row(r.data.token); await sweep(b.s, new Date(Date.now() + 40 * 60_000)); expect((await row(r.data.token)).status).toBe('cancelled');
  await b.webhook('checkout.session.completed', { id: o.checkoutId, object: 'checkout.session', client_reference_id: o.id, payment_intent: 'pi_late', payment_status: 'paid', status: 'complete' }); expect(b.till.refunds).toContain('pi_late'); expect((await row(r.data.token))).toMatchObject({ status: 'cancelled', paymentStatus: 'refunded' });
});
it('says so when the payment page can’t open, and leaves no order behind', async () => { b.till.down = true; const r = await order(b.client(), { payment: 'online', email: 'down@example.com' }); b.till.down = false; expect([r.status, r.data.error.code]).toEqual([502, 'payment_down']); expect((await b.db.select().from(t.orders).where(eq(t.orders.email, 'down@example.com')))[0]!.status).toBe('cancelled'); });
it('lets a guest cancel until the kitchen accepts', async () => {
  const c = b.client(), a = await order(c), z = await order(c), desk = await b.as('orders'); expect((await c('POST', `/orders/${a.data.token}/cancel`)).data.status).toBe('cancelled');
  await desk('POST', `/admin/orders/${(await row(z.data.token)).id}/status`, { to: 'accepted' }); expect((await c('POST', `/orders/${z.data.token}/cancel`)).status).toBe(409);
});
it('rejects a cross-site order and nonsense input', async () => { const c = b.client(); expect((await c('POST', '/orders', {}, { origin: 'https://evil.test' })).status).toBe(403); const r = await order(c, { email: 'nope', name: '' }, 1); expect(r.status).toBe(422); expect(Object.keys(r.data.error.fields).sort()).toEqual(['email', 'name']); expect((await order(c, { lines: [{ ...KING, qty: -3 }] }, 1)).status).toBe(422); });
