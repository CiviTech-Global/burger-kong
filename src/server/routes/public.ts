import { eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { orderInput, quoteInput, reviewInput } from '../../lib/schemas.ts';
import { ping } from '../db.ts';
import { body, fail, type App, type Ctx } from '../http.ts';
import { servePhoto } from '../media.ts';
import { byToken, changeStatus, paidTooLate, placeOrder, quoteFor, settle, view } from '../orders.ts';
import * as t from '../schema.ts';
import { clientIp, limiter } from '../security.ts';
import { readShop } from '../shop.ts';

export async function webhook(c: Ctx) {
  const s = c.get('s'), pay = s.pay ?? fail(404, 'not_found', 'Not found.');
  let e; try { e = pay.read(await c.req.text(), c.req.header('stripe-signature') ?? ''); } catch { fail(400, 'bad_signature', 'Bad signature.'); }
  if (e) {
    // The order's own ID travels with the payment, in case this arrives before the checkout ID is stored.
    let [o] = await s.db.select().from(t.orders).where(eq(t.orders.checkoutId, e.checkoutId));
    if (!o && e.checkout.orderId && /^[0-9a-f-]{36}$/.test(e.checkout.orderId)) [o] = await s.db.update(t.orders).set({ checkoutId: e.checkoutId }).where(eq(t.orders.id, e.checkout.orderId)).returning();
    if (o) { if (e.checkout.state === 'paid') await paidTooLate(s, o, e.checkout.paymentId); await settle(s, o, e.checkout); }
  }
  return c.json({ received: true });
}

export function publicRoutes() {
  const ordering = limiter(12, 10 * 60_000), quoting = limiter(240, 60_000), codes = limiter(30, 10 * 60_000);
  return new Hono<App>()
    .get('/health', async (c) => { await ping(c.get('s').db); return c.json({ ok: true }); })
    .get('/shop', async (c) => c.json(await readShop(c.get('s'))))
    .get('/media/:name', (c) => servePhoto(c.get('s').env.MEDIA_DIR, c.req.param('name')))
    .post('/quote', async (c) => { quoting(clientIp(c)); const b = await body(c, quoteInput); if (b.code) codes(`${clientIp(c)}|code|${b.code}`); return c.json(await quoteFor(c.get('s'), b, c.get('user'))); })
    .post('/orders', async (c) => {
      ordering(clientIp(c));
      const { order, payUrl } = await placeOrder(c.get('s'), await body(c, orderInput), c.get('user'));
      return c.json({ token: order.token, number: order.number, payUrl }, 201);
    })
    .get('/orders/:token', async (c) => {
      const s = c.get('s'); let o = await byToken(s, c.req.param('token'));
      if (o.status === 'awaiting_payment') o = await settle(s, o).catch((e) => { console.error(JSON.stringify({ level: 'error', msg: 'payment check failed', err: String(e) })); return o; });
      return c.json((await view(s.db, [o]))[0]);
    })
    .post('/orders/:token/cancel', async (c) => {
      const s = c.get('s'), o = await byToken(s, c.req.param('token'));
      if (!['awaiting_payment', 'new'].includes(o.status)) fail(409, 'moved', 'The kitchen has already started, so this can’t be cancelled here. Please call us.');
      if (o.status === 'awaiting_payment' && o.checkoutId) { const now = await settle(s, o); if (now.status === 'awaiting_payment') await s.pay?.expire(o.checkoutId); }
      return c.json((await view(s.db, [await changeStatus(s, o.id, 'cancelled', 'customer')]))[0]);
    })
    .post('/orders/:token/review', async (c) => {
      const s = c.get('s'), o = await byToken(s, c.req.param('token')), b = await body(c, reviewInput);
      if (o.status !== 'completed') fail(409, 'too_soon', 'You can review an order once you have it.');
      const [r] = await s.db.insert(t.reviews).values({ ...b, orderId: o.id }).onConflictDoNothing().returning();
      return r ? c.json({ ok: true }, 201) : fail(409, 'reviewed', 'You’ve already reviewed this order.');
    });
}
