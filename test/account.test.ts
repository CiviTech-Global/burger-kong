import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, expect, it } from 'vitest';
import * as t from '../src/server/schema.ts';
import { boot, KING, order } from './harness.ts';

let b: Awaited<ReturnType<typeof boot>>;
beforeAll(async () => { b = await boot(); }); afterAll(() => b.close());
const finish = async (token: string) => { const desk = await b.as('orders'), [o] = await b.db.select().from(t.orders).where(eq(t.orders.token, token)); for (const to of ['accepted', 'preparing', 'ready', 'completed']) await desk('POST', `/admin/orders/${o!.id}/status`, { to }); };
const points = async (c: Awaited<ReturnType<typeof b.as>>) => (await c('GET', '/me')).data.user.points;

it('earns points when an order is done, spends them once and gives them back on cancelling', async () => {
  const c = await b.as('customer'), me = { email: c.email }, r = await order(c, { ...me, lines: [{ ...KING, qty: 5 }] }); expect(await points(c)).toBe(0); await finish(r.data.token); expect(await points(c)).toBe(645);
  const rs = await Promise.all([order(c, { ...me, reward: 'reward-5' }), order(c, { ...me, reward: 'reward-5' })]), won = rs.filter((x) => x.status === 201); expect(won).toHaveLength(1); expect(await points(c)).toBe(145); await c('POST', `/orders/${won[0]!.data.token}/cancel`); expect(await points(c)).toBe(645);
  expect((await order(b.client(), { reward: 'reward-5' })).data.error.message).toContain('Sign in');
});
it('thanks both friends once, on the first completed order', async () => {
  const a = await b.as('customer'), code = (await a('GET', '/me')).data.user.referral, friend = await b.as('customer', { referral: code }), one = await order(friend, { email: friend.email }); expect(await points(a)).toBe(0); await finish(one.data.token); expect([await points(a), await points(friend)]).toEqual([150, 150 + 129]);
  await finish((await order(friend, { email: friend.email })).data.token); expect(await points(a)).toBe(150); expect((await b.client()('POST', '/auth/register', { name: 'X', email: 'x@example.com', password: 'correct horse', referral: 'KONGNOPE' })).status).toBe(422);
});
it('gives birthday points once a year, and fixes the date once set', async () => { const c = await b.as('customer'), birthday = `1990-${new Date().toISOString().slice(5, 7)}-01`, p = { name: 'A', phone: '', news: false }; await c('PATCH', '/me', { ...p, birthday }); expect(await points(c)).toBe(200); expect(await points(c)).toBe(200); expect((await c('PATCH', '/me', { ...p, birthday: '1990-02-02' })).status).toBe(422); });
it('keeps orders and addresses to their owner', async () => {
  const a = await b.as('customer'), z = await b.as('customer'), r = await order(a, { email: a.email }), [o] = (await a('GET', '/me/orders')).data; expect(o.token).toBe(r.data.token); expect((await z('GET', '/me/orders')).data).toEqual([]); expect((await z('PUT', `/me/orders/${o.id}/favorite`, { on: true })).status).toBe(404); expect((await a('PUT', `/me/orders/${o.id}/favorite`, { on: true })).status).toBe(200);
  const [home] = (await a('POST', '/me/addresses', { label: 'Home', street: '1 High Street', city: 'Town', postcode: '12345' })).data; await z('DELETE', `/me/addresses/${home.id}`); await z('PUT', `/me/addresses/${home.id}`, { label: 'Mine', street: 'x', city: 'y' }); expect((await a('GET', '/me/addresses')).data).toMatchObject([{ label: 'Home' }]);
});
it('signs in, resets a password by email and signs out everywhere', async () => {
  const c = await b.as('customer'); expect((await b.client()('POST', '/auth/login', { email: c.email, password: 'wrong wrong' })).status).toBe(401); await b.client()('POST', '/auth/forgot', { email: c.email }); const token = b.outbox.at(-1)!.text.match(/reset=([\w-]+)/)![1], fresh = b.client();
  expect((await fresh('POST', '/auth/reset', { token, password: 'a brand new one' })).status).toBe(200); expect((await b.client()('POST', '/auth/reset', { token, password: 'a brand new one' })).status).toBe(400); expect((await c('GET', '/me')).data.user).toBeNull(); expect((await fresh('GET', '/me')).data.user.email).toBe(c.email);
});
it('slows down password guessing', async () => { const c = b.client(), last = []; for (let i = 0; i < 12; i++) last.push((await c('POST', '/auth/login', { email: 'victim@example.com', password: 'guess guess' })).status); expect(last.at(-1)).toBe(429); });
it('deletes a customer and takes them out of past orders', async () => {
  const c = await b.as('customer'), x = await order(c, { email: c.email }), y = await order(c, { email: c.email }); expect((await c('POST', '/me/delete', { password: 'correct horse' })).data.error.code).toBe('open_order'); await finish(x.data.token); await finish(y.data.token); expect((await c('POST', '/me/delete', { password: 'nope' })).status).toBe(403); expect((await c('POST', '/me/delete', { password: 'correct horse' })).status).toBe(200);
  expect((await b.db.select().from(t.orders)).some((o) => o.email === c.email)).toBe(false); expect((await b.db.select().from(t.orders).where(eq(t.orders.name, 'Deleted customer')))).toHaveLength(2); expect((await b.client()('GET', `/orders/${x.data.token}`)).status).toBe(404);
});
