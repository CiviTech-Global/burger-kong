import { and, asc, count, desc, eq, gte, inArray, lt, ne, sql, sum } from 'drizzle-orm';
import { money } from '../lib/money.ts';
import { showDay, showTime, slotOf, timeSlots } from '../lib/hours.ts';
import { isFinal, nextStatus, type OrderStatus } from '../lib/options.ts';
import { inZone, quote } from '../lib/pricing.ts';
import type { OrderInput } from '../lib/schemas.ts';
import type { LineInput, OrderView, Promo, Quote, Settings, Zone } from '../lib/types.ts';
import { ApiError, fail, type User } from './http.ts';
import { trySend } from './mail.ts';
import * as t from './schema.ts';
import { newToken } from './security.ts';
import type { Services } from './services.ts';
import { readMenu, readPromos, readSettings, readZones, type Tx } from './shop.ts';

type Row = typeof t.orders.$inferSelect;
export interface Basket { lines: LineInput[]; mode: 'pickup' | 'delivery'; zone: string | null; code: string; reward: string | null }
/** Abandoned payments free their time slot, code and points after this long. The payment page itself closes after 31 minutes. */
const PAYMENT_MINUTES = 35;

export const balance = async (db: Tx, userId: string) => Number((await db.select({ n: sum(t.points.amount) }).from(t.points).where(eq(t.points.userId, userId)))[0]?.n ?? 0);
const live = ne(t.orders.status, 'cancelled');

/** Drops promotions this customer or everyone has used up. Needs the email for limits that are per person. */
async function stillAllowed(db: Tx, promos: Promo[], email: string) {
  const limited = promos.filter((p) => p.maxUses || p.perCustomer || p.firstOrder);
  if (!limited.length) return new Map<string, string>();
  const why = new Map<string, string>(), ids = limited.map((p) => p.id), used = await db.select({ id: t.orders.promoId, email: t.orders.email, n: count() }).from(t.orders).where(and(inArray(t.orders.promoId, ids), live)).groupBy(t.orders.promoId, t.orders.email);
  const [before] = email ? await db.select({ n: count() }).from(t.orders).where(and(eq(t.orders.email, email), live)) : [{ n: 0 }];
  for (const p of limited) {
    const mine = used.filter((u) => u.id === p.id), all = mine.reduce((n, u) => n + u.n, 0), own = mine.find((u) => u.email === email)?.n ?? 0;
    if (p.maxUses && all >= p.maxUses) why.set(p.id, 'has been used up');
    else if (p.perCustomer && email && own >= p.perCustomer) why.set(p.id, 'has already been used with this email');
    else if (p.firstOrder && before!.n > 0) why.set(p.id, 'is for first orders only');
  }
  return why;
}

export interface Evaluation { quote: Quote; zone: Zone | null; settings: Settings; lead: number }
/** Prices a basket from the database. Nothing the browser says about price or availability is used. */
export async function evaluate(db: Tx, b: Basket, user: User | null, email: string, now: Date): Promise<Evaluation> {
  const [menu, settings, zones, promos] = await Promise.all([readMenu(db), readSettings(db), readZones(db), readPromos(db)]);
  const zone = zones.find((z) => z.id === b.zone) ?? null, blocked = await stillAllowed(db, promos, email), coded = b.code ? (promos.find((p) => p.code === b.code) ?? null) : null;
  const bad = b.code && (!coded ? `We don’t know the code ${b.code}.` : blocked.has(coded.id) ? `${b.code} ${blocked.get(coded.id)}.` : '');
  const reward = b.reward && settings.loyalty.on && user ? (settings.loyalty.rewards.find((r) => r.id === b.reward) ?? null) : null;
  const q = quote({ lines: b.lines, menu, settings, mode: b.mode, zone, now, automatic: promos.filter((p) => !p.code && !blocked.has(p.id)), coded: bad ? null : coded, reward, points: reward ? await balance(db, user!.id) : 0, signedIn: !!user });
  if (bad) q.problems.push({ code: 'promo', message: bad });
  if (b.reward && !reward) q.problems.push({ code: 'reward', message: user ? 'That reward is no longer offered.' : 'Sign in to use your points.' });
  if (!user) q.earns = 0;
  return { quote: q, zone, settings, lead: settings.ordering.prepMinutes + (b.mode === 'delivery' ? (zone?.minutes ?? 0) : 0) };
}
/** How many orders are due in each slot from now on. */
async function busy(db: Tx, s: Settings, now: Date) {
  const rows = await db.select({ dueAt: t.orders.dueAt }).from(t.orders).where(and(live, ne(t.orders.status, 'completed'), gte(t.orders.dueAt, new Date(now.getTime() - 36e5)))), n = new Map<string, number>();
  for (const r of rows) { const k = slotOf(r.dueAt, s); n.set(k, (n.get(k) ?? 0) + 1); }
  return (at: string) => n.get(slotOf(new Date(at), s)) ?? 0;
}
export async function quoteFor(s: Services, b: Basket, user: User | null, now = new Date()) {
  const e = await evaluate(s.db, b, user, user?.email ?? '', now);
  return { ...e.quote, times: timeSlots(now, e.lead, e.settings, await busy(s.db, e.settings, now)), lead: e.lead };
}

export async function placeOrder(s: Services, o: OrderInput, user: User | null, now = new Date()): Promise<{ order: Row; payUrl: string | null }> {
  const { db } = s;
  await sweep(s, now);
  const again = async () => { const [r] = await db.select().from(t.orders).where(eq(t.orders.requestKey, o.requestKey)); return r && r.email === o.email ? r : null; };
  let row = await again();
  if (row?.status === 'cancelled') fail(409, 'cancelled', 'That order was cancelled. Please order again.');
  if (!row) {
    row = await db.transaction(async (tx) => {
      // One order at a time through the counting below, so the last slot, code or point can't be spent twice.
      await tx.execute(sql`select pg_advisory_xact_lock(7001)`);
      const e = await evaluate(tx, o, user, o.email, now), { ordering } = e.settings, q = e.quote;
      if (!ordering.on) fail(409, 'closed', ordering.message || 'We aren’t taking online orders right now.');
      if (!ordering[o.mode]) fail(409, 'mode', o.mode === 'pickup' ? 'Pickup isn’t available right now.' : 'Delivery isn’t available right now.');
      if (o.payment === 'online' ? !(s.pay && ordering.payOnline) : !ordering.payOnHandover) fail(409, 'payment', 'That way of paying isn’t available. Please choose another.');
      if (o.mode === 'delivery') { if (!e.zone) fail(422, 'zone', 'Choose your delivery area.', { fields: { zone: 'Choose your delivery area' } }); if (!inZone(e.zone, o.address!.postcode)) fail(422, 'zone', `That postcode is outside ${e.zone.name}. Check it, or choose pickup.`, { fields: { 'address.postcode': `Outside ${e.zone.name}` } }); }
      if (q.problems.length) fail(409, 'problems', q.problems[0]!.message, { quote: q });
      if (q.totals.total !== o.expected) fail(409, 'changed', `The total is now ${money(q.totals.total, e.settings)}. Please check it and order again.`, { quote: q });
      const times = timeSlots(now, e.lead, e.settings, await busy(tx, e.settings, now));
      if (o.at ? !times.days.some((d) => d.slots.some((x) => x.at === new Date(o.at!).toISOString() && !x.full)) : !times.asap) fail(409, 'time', o.at ? 'That time has just been taken. Please choose another.' : 'We can’t make this straight away. Please choose a time.', { fields: { at: 'Choose another time' } });
      const online = o.payment === 'online', [r] = await tx.insert(t.orders).values({
        token: newToken(), requestKey: o.requestKey, status: online && q.totals.total > 0 ? 'awaiting_payment' : 'new', mode: o.mode, asap: !o.at, dueAt: new Date(o.at ?? times.asap!), userId: user?.id ?? null, name: o.name, email: o.email, phone: o.phone, address: o.mode === 'delivery' ? o.address : null, zoneId: e.zone?.id ?? null, zone: o.mode === 'delivery' ? e.zone!.name : null, note: o.note,
        input: o.lines, lines: q.lines, offer: q.offer, promoId: q.offer?.type === 'promo' ? q.offer.id : null, totals: q.totals, total: q.totals.total, earns: user ? q.earns : 0, currency: e.settings.currency, payment: o.payment, paymentStatus: q.totals.total === 0 ? 'paid' : 'unpaid', createdAt: now, updatedAt: now,
      }).returning();
      if (q.offer?.points && user) await tx.insert(t.points).values({ userId: user.id, amount: -q.offer.points, reason: `spent:${r!.id}`, label: `${q.offer.name} on order ${r!.number}` });
      await tx.insert(t.orderEvents).values({ orderId: r!.id, status: r!.status, actor: 'customer', createdAt: now });
      return r!;
    });
    if (row.status === 'new') await announce(s, row);
  }
  if (row.status !== 'awaiting_payment') return { order: row, payUrl: null };
  try {
    // The provider returns the same page when asked twice about one order.
    const back = `${s.env.SITE_URL}/order/${row.token}/`, c = await s.pay!.start({ orderId: row.id, number: row.number, total: row.total, currency: row.currency, email: row.email, back, cancel: back });
    const [r] = await db.update(t.orders).set({ checkoutId: c.id }).where(eq(t.orders.id, row.id)).returning();
    return { order: r!, payUrl: c.url };
  } catch (e) {
    console.error(JSON.stringify({ level: 'error', msg: 'payment page failed', err: String(e) }));
    await changeStatus(s, row.id, 'cancelled', 'system', 'The payment page could not be opened').catch(() => {});
    return fail(502, 'payment_down', 'We couldn’t open the payment page, so nothing was ordered or charged. Try again, or choose to pay in person.');
  }
}

/** The one way an order changes status. Points, refunds and emails follow from here. */
export async function changeStatus(s: Services, id: string, to: OrderStatus, actor: string, note = ''): Promise<Row> {
  const { db } = s, [seen] = await db.select().from(t.orders).where(eq(t.orders.id, id));
  if (!seen) fail(404, 'not_found', 'Not found.');
  const check = (r: Row) => { if (to === 'cancelled' ? isFinal(r.status) : nextStatus(r.status, r.mode) !== to && !(r.status === 'awaiting_payment' && to === 'new')) fail(409, 'moved', `This order is already ${r.status.replaceAll('_', ' ')}.`); };
  check(seen);
  let refunded = false;
  if (to === 'cancelled' && seen.payment === 'online' && seen.paymentStatus === 'paid' && seen.paymentId) {
    // Money first: an order is never shown as cancelled while the payment is still held.
    if (!s.pay) fail(409, 'payment', 'Card payments are switched off, so this can’t be refunded from here.');
    try { await s.pay.refund(seen.paymentId, `refund-${seen.id}`); refunded = true; } catch (e) { console.error(JSON.stringify({ level: 'error', msg: 'refund failed', order: seen.number, err: String(e) })); fail(502, 'refund', 'The refund didn’t go through, so the order was not cancelled. Try again, or refund it with your payment provider.'); }
  }
  const row = await db.transaction(async (tx) => {
    const [r] = await tx.select().from(t.orders).where(eq(t.orders.id, id)).for('update'); check(r!);
    const [n] = await tx.update(t.orders).set({ status: to, updatedAt: new Date(), ...(refunded ? { paymentStatus: 'refunded' as const } : to === 'completed' && r!.payment === 'handover' ? { paymentStatus: 'paid' as const } : {}) }).where(eq(t.orders.id, id)).returning();
    await tx.insert(t.orderEvents).values({ orderId: id, status: to, actor, note });
    if (n!.userId && to === 'completed') await reward(tx, n!);
    if (n!.userId && to === 'cancelled' && n!.offer?.points) await tx.insert(t.points).values({ userId: n!.userId, amount: n!.offer.points, reason: `returned:${id}`, label: `Points back from order ${n!.number}` }).onConflictDoNothing();
    return n!;
  });
  if (to === 'new') await announce(s, row); else await tell(s, row, refunded);
  return row;
}
async function reward(tx: Tx, o: Row) {
  if (o.earns > 0) await tx.insert(t.points).values({ userId: o.userId!, amount: o.earns, reason: `order:${o.id}`, label: `Order ${o.number}` }).onConflictDoNothing();
  const { loyalty } = await readSettings(tx); if (!loyalty.on || !loyalty.referralPoints) return;
  const [u] = await tx.select().from(t.users).where(eq(t.users.id, o.userId!)); if (!u?.referredBy) return;
  // "referral" can exist once per new customer, so only their first completed order counts.
  const [first] = await tx.insert(t.points).values({ userId: u.id, amount: loyalty.referralPoints, reason: 'referral', label: 'Welcome from a friend' }).onConflictDoNothing().returning();
  if (first) await tx.insert(t.points).values({ userId: u.referredBy, amount: loyalty.referralPoints, reason: `friend:${u.id}`, label: 'A friend’s first order' }).onConflictDoNothing();
}

/** Brings one unpaid order in line with what the payment provider says. */
export async function settle(s: Services, o: Row, known?: { state: string; paymentId: string | null }): Promise<Row> {
  if (o.status !== 'awaiting_payment' || !o.checkoutId || !s.pay) return o;
  const c = known ?? (await s.pay.look(o.checkoutId));
  if (c.state === 'paid') {
    const [r] = await s.db.update(t.orders).set({ paymentStatus: 'paid', paymentId: c.paymentId }).where(and(eq(t.orders.id, o.id), eq(t.orders.status, 'awaiting_payment'))).returning();
    if (!r) return (await s.db.select().from(t.orders).where(eq(t.orders.id, o.id)))[0]!;
    return moved(s, o.id, changeStatus(s, o.id, 'new', 'payment'));
  }
  return c.state === 'expired' ? moved(s, o.id, changeStatus(s, o.id, 'cancelled', 'system', 'The payment was not completed')) : o;
}
/** The webhook and the customer's return can arrive together. Whichever is second simply reads the result. */
const moved = async (s: Services, id: string, change: Promise<Row>) => { try { return await change; } catch (e) { if (e instanceof ApiError && e.code === 'moved') return (await s.db.select().from(t.orders).where(eq(t.orders.id, id)))[0]!; throw e; } };
/** A paid message for an order that was already cancelled: give the money back. */
export async function paidTooLate(s: Services, o: Row, paymentId: string | null) {
  if (o.status !== 'cancelled' || o.paymentStatus !== 'unpaid' || !paymentId || !s.pay) return;
  await s.pay.refund(paymentId, `refund-${o.id}`);
  await s.db.update(t.orders).set({ paymentStatus: 'refunded', paymentId }).where(eq(t.orders.id, o.id));
}
export async function sweep(s: Services, now = new Date()) {
  const old = await s.db.select().from(t.orders).where(and(eq(t.orders.status, 'awaiting_payment'), lt(t.orders.createdAt, new Date(now.getTime() - PAYMENT_MINUTES * 60_000)))).limit(5);
  for (const o of old) try { const r = await settle(s, o); if (r.status === 'awaiting_payment') { if (o.checkoutId) await s.pay?.expire(o.checkoutId); await changeStatus(s, o.id, 'cancelled', 'system', 'The payment was not completed'); } } catch (e) { console.error(JSON.stringify({ level: 'error', msg: 'unpaid order check failed', order: o.number, err: String(e) })); }
}

export async function view(db: Tx, rows: Row[]): Promise<OrderView[]> {
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id), [events, reviews] = await Promise.all([db.select().from(t.orderEvents).where(inArray(t.orderEvents.orderId, ids)).orderBy(asc(t.orderEvents.createdAt)), db.select({ id: t.reviews.orderId }).from(t.reviews).where(inArray(t.reviews.orderId, ids))]);
  return rows.map((r) => ({
    id: r.id, number: r.number, token: r.token, status: r.status, mode: r.mode, dueAt: r.dueAt.toISOString(), asap: r.asap, createdAt: r.createdAt.toISOString(), name: r.name, lines: r.lines, input: r.input, offer: r.offer, totals: r.totals, currency: r.currency, payment: r.payment, paymentStatus: r.paymentStatus, address: r.address, zone: r.zone, note: r.note, favorite: r.favorite, earned: r.earns,
    events: events.filter((e) => e.orderId === r.id).map((e) => ({ status: e.status, at: e.createdAt.toISOString(), note: e.actor === 'customer' ? '' : e.note })), reviewed: reviews.some((x) => x.id === r.id),
  }));
}
export const byToken = async (s: Services, token: string) => { const [o] = await s.db.select().from(t.orders).where(eq(t.orders.token, token)); return o ?? fail(404, 'not_found', 'We can’t find that order.'); };
export const ordersOf = async (db: Tx, userId: string) => view(db, await db.select().from(t.orders).where(eq(t.orders.userId, userId)).orderBy(desc(t.orders.createdAt)).limit(50));

// Messages
const summary = (o: Row, s: Settings) => { const m = (n: number) => money(n, { currency: o.currency, locale: s.locale }); return [...o.lines.map((l) => `${l.qty} x ${l.name}  ${m(l.total)}${l.parts.length ? `\n    ${l.parts.map((p) => p.label).join(', ')}` : ''}${l.note ? `\n    Note: ${l.note}` : ''}`), '', `Subtotal ${m(o.totals.subtotal)}`, ...(o.totals.discount ? [`${o.offer?.name} -${m(o.totals.discount)}`] : []), ...(o.mode === 'delivery' ? [`Delivery ${m(o.totals.delivery)}`] : []), ...(o.totals.tax ? [`${o.totals.taxName}${o.totals.taxIncluded ? ' (included)' : ''} ${m(o.totals.tax)}`] : []), `Total ${m(o.total)}`].join('\n'); };
const when = (o: Row, s: Settings) => `${o.mode === 'pickup' ? 'Pickup' : 'Delivery'} ${o.asap ? 'around' : 'at'} ${showTime(o.dueAt, s)}, ${showDay(o.dueAt, s)}`;
async function announce(s: Services, o: Row) {
  const set = await readSettings(s.db), link = `${s.env.SITE_URL}/order/${o.token}/`, paid = o.paymentStatus === 'paid' ? 'Paid.' : o.mode === 'pickup' ? 'You pay when you collect.' : 'You pay at the door.';
  await trySend(s.mail, o.email, `We have your order ${o.number}`, `Hi ${o.name},\n\nWe have your order. ${when(o, set)}. ${paid}\n\n${summary(o, set)}\n\nFollow it here:\n${link}`);
  await trySend(s.mail, s.env.STAFF_EMAIL, `New order ${o.number}`, `${when(o, set)}\n${o.name}, ${o.phone}\n\n${summary(o, set)}${o.note ? `\n\nNote: ${o.note}` : ''}\n\n${s.env.SITE_URL}/admin/`);
}
async function tell(s: Services, o: Row, refunded: boolean) {
  const set = await readSettings(s.db), text = { accepted: `We’ve accepted your order. ${when(o, set)}.`, ready: o.mode === 'pickup' ? 'Your order is ready. Come and get it while it’s hot.' : '', on_the_way: 'Your order has left the kitchen and is on its way.', cancelled: `Your order was cancelled.${refunded ? ' We’ve refunded your card; your bank may take a few days to show it.' : o.paymentStatus === 'paid' ? '' : ' You haven’t been charged.'}` }[o.status as string];
  if (text) await trySend(s.mail, o.email, `Order ${o.number}: ${o.status === 'cancelled' ? 'cancelled' : o.status === 'ready' ? 'ready to collect' : o.status === 'on_the_way' ? 'on its way' : 'accepted'}`, `Hi ${o.name},\n\n${text}\n\n${s.env.SITE_URL}/order/${o.token}/`);
}
