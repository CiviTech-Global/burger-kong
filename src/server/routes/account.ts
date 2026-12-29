import { and, desc, eq, gt, lt, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { z } from 'zod';
import { localParts } from '../../lib/hours.ts';
import { credentials, email, password, profile, registration, savedAddress } from '../../lib/schemas.ts';
import type { Me } from '../../lib/types.ts';
import { body, fail, me, uuidParam, type App, type Ctx, type User } from '../http.ts';
import { trySend } from '../mail.ts';
import { balance, ordersOf } from '../orders.ts';
import * as t from '../schema.ts';
import { checkPassword, clientIp, hashPassword, limiter, newToken, referralCode, sha } from '../security.ts';
import { readSettings } from '../shop.ts';

const DAYS = 30;
const secure = (c: Ctx) => c.get('s').env.SITE_URL.startsWith('https:');
const cookieName = (c: Ctx) => (secure(c) ? '__Host-kong' : 'kong');
const cookieOptions = (c: Ctx) => ({ httpOnly: true, secure: secure(c), sameSite: 'Lax', path: '/' }) as const;
async function startSession(c: Ctx, userId: string) {
  const token = newToken(), { db } = c.get('s');
  await db.delete(t.sessions).where(lt(t.sessions.expiresAt, new Date()));
  await db.insert(t.sessions).values({ tokenHash: sha(token), userId, expiresAt: new Date(Date.now() + DAYS * 864e5) });
  setCookie(c, cookieName(c), token, { ...cookieOptions(c), maxAge: DAYS * 86400 });
}
export async function currentUser(c: Ctx): Promise<User | null> {
  const token = getCookie(c, cookieName(c)); if (!token) return null;
  const [u] = await c.get('s').db.select({ id: t.users.id, email: t.users.email, name: t.users.name, phone: t.users.phone, role: t.users.role }).from(t.sessions).innerJoin(t.users, eq(t.users.id, t.sessions.userId)).where(and(eq(t.sessions.tokenHash, sha(token)), gt(t.sessions.expiresAt, new Date()), eq(t.users.active, true)));
  return u ?? null;
}
async function whoAmI(c: Ctx): Promise<Me | null> {
  const u = c.get('user'); if (!u) return null;
  const { db } = c.get('s'), [r] = await db.select().from(t.users).where(eq(t.users.id, u.id)), s = await readSettings(db);
  if (r!.birthday && s.loyalty.on && s.loyalty.birthdayPoints) {
    const today = localParts(new Date(), s.timeZone).date;
    if (today.slice(5, 7) === r!.birthday.slice(5, 7)) await db.insert(t.points).values({ userId: u.id, amount: s.loyalty.birthdayPoints, reason: `birthday:${today.slice(0, 4)}`, label: 'Happy birthday from Kong' }).onConflictDoNothing();
  }
  return { id: r!.id, email: r!.email, name: r!.name, phone: r!.phone, birthday: r!.birthday, role: r!.role, points: await balance(db, u.id), referral: r!.referral, news: r!.news };
}

export function accountRoutes() {
  const signIn = limiter(10, 15 * 60_000), signUp = limiter(10, 60 * 60_000), forgot = limiter(5, 60 * 60_000);
  const own = (c: Ctx) => and(eq(t.addresses.id, uuidParam(c)), eq(t.addresses.userId, me(c).id));
  return new Hono<App>()
    .post('/auth/register', async (c) => {
      signUp(clientIp(c));
      const b = await body(c, registration), { db } = c.get('s'), [friend] = b.referral ? await db.select({ id: t.users.id }).from(t.users).where(eq(t.users.referral, b.referral)) : [];
      if (b.referral && !friend) fail(422, 'invalid', 'We don’t know that friend code.', { fields: { referral: 'We don’t know that code' } });
      const [u] = await db.insert(t.users).values({ email: b.email, name: b.name, phone: b.phone, news: b.news, referral: referralCode(), referredBy: friend?.id ?? null, passwordHash: await hashPassword(b.password) }).onConflictDoNothing({ target: t.users.email }).returning({ id: t.users.id });
      if (!u) fail(409, 'email_taken', 'There is already an account with this email. Sign in instead.', { fields: { email: 'Already registered' } });
      await startSession(c, u.id); return c.json({ ok: true }, 201);
    })
    .post('/auth/login', async (c) => {
      const b = await body(c, credentials); signIn(`${clientIp(c)}|${b.email}`); signIn(`email|${b.email}`);
      const [u] = await c.get('s').db.select().from(t.users).where(eq(t.users.email, b.email));
      if (!(await checkPassword(b.password, u?.passwordHash)) || !u!.active) fail(401, 'bad_login', 'That email and password don’t match.');
      await startSession(c, u!.id); return c.json({ ok: true });
    })
    .post('/auth/logout', async (c) => {
      const token = getCookie(c, cookieName(c)); if (token) await c.get('s').db.delete(t.sessions).where(eq(t.sessions.tokenHash, sha(token)));
      deleteCookie(c, cookieName(c), cookieOptions(c)); return c.json({ ok: true });
    })
    .post('/auth/forgot', async (c) => {
      forgot(clientIp(c));
      const { db, env, mail } = c.get('s'); if (!mail) fail(409, 'no_email', 'This site can’t send email yet, so passwords can’t be reset online. Please contact us.');
      const b = await body(c, z.object({ email })), [u] = await db.select().from(t.users).where(and(eq(t.users.email, b.email), eq(t.users.active, true)));
      if (u) { const token = newToken(); await db.insert(t.resets).values({ tokenHash: sha(token), userId: u.id, expiresAt: new Date(Date.now() + 36e5) }); await trySend(mail, u.email, 'Reset your password', `Use this link within an hour to choose a new password:\n\n${env.SITE_URL}/account/?reset=${token}\n\nIf you didn’t ask for this, you can ignore it.`); }
      return c.json({ ok: true });                 // the same answer whether or not the account exists
    })
    .post('/auth/reset', async (c) => {
      forgot(clientIp(c));
      const { db } = c.get('s'), b = await body(c, z.object({ token: z.string().min(20).max(100), password })), [r] = await db.delete(t.resets).where(eq(t.resets.tokenHash, sha(b.token))).returning();
      if (!r || r.expiresAt < new Date()) fail(400, 'bad_token', 'This link has expired. Ask for a new one.');
      await db.update(t.users).set({ passwordHash: await hashPassword(b.password) }).where(eq(t.users.id, r.userId)); await db.delete(t.sessions).where(eq(t.sessions.userId, r.userId));
      await startSession(c, r.userId); return c.json({ ok: true });
    })
    .get('/me', async (c) => c.json({ user: await whoAmI(c) }))
    .patch('/me', async (c) => {
      const u = me(c), { db } = c.get('s'), b = await body(c, profile), [r] = await db.select({ birthday: t.users.birthday }).from(t.users).where(eq(t.users.id, u.id));
      if (r!.birthday && b.birthday !== r!.birthday) fail(422, 'invalid', 'Your birthday can only be set once. Contact us to correct it.', { fields: { birthday: 'Already set' } });
      await db.update(t.users).set(b).where(eq(t.users.id, u.id)); return c.json({ user: await whoAmI(c) });
    })
    .post('/me/password', async (c) => {
      const u = me(c), { db } = c.get('s'), b = await body(c, z.object({ current: z.string().max(200), next: password })); signIn(`pw|${u.id}`);
      const [row] = await db.select().from(t.users).where(eq(t.users.id, u.id));
      if (!(await checkPassword(b.current, row?.passwordHash))) fail(403, 'bad_login', 'Your current password isn’t right.', { fields: { current: 'Not right' } });
      await db.update(t.users).set({ passwordHash: await hashPassword(b.next) }).where(eq(t.users.id, u.id)); await db.delete(t.sessions).where(eq(t.sessions.userId, u.id));   // sign out everywhere else
      await startSession(c, u.id); return c.json({ ok: true });
    })
    .post('/me/delete', async (c) => {
      const u = me(c), { db } = c.get('s'), b = await body(c, z.object({ password: z.string().max(200) })); signIn(`pw|${u.id}`);
      const [row] = await db.select().from(t.users).where(eq(t.users.id, u.id));
      if (!(await checkPassword(b.password, row?.passwordHash))) fail(403, 'bad_login', 'That password isn’t right.', { fields: { password: 'Not right' } });
      if (u.role !== 'customer') fail(409, 'staff', 'Staff accounts are removed by the owner.');
      if ((await ordersOf(db, u.id)).some((o) => !['completed', 'cancelled'].includes(o.status))) fail(409, 'open_order', 'You have an order in progress. Try again once it’s done.');
      // The sale stays for the accounts; the person is taken out of it.
      await db.transaction(async (tx) => { await tx.update(t.orders).set({ name: 'Deleted customer', email: '', phone: '', address: null, note: '', userId: null, token: sql`replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')` }).where(eq(t.orders.userId, u.id)); await tx.delete(t.users).where(eq(t.users.id, u.id)); });
      deleteCookie(c, cookieName(c), cookieOptions(c)); return c.json({ ok: true });
    })
    .get('/me/orders', async (c) => c.json(await ordersOf(c.get('s').db, me(c).id)))
    .put('/me/orders/:id/favorite', async (c) => {
      const b = await body(c, z.object({ on: z.boolean() })), [o] = await c.get('s').db.update(t.orders).set({ favorite: b.on }).where(and(eq(t.orders.id, uuidParam(c)), eq(t.orders.userId, me(c).id))).returning({ id: t.orders.id });
      return o ? c.json({ ok: true }) : fail(404, 'not_found', 'Not found.');
    })
    .get('/me/points', async (c) => c.json((await c.get('s').db.select().from(t.points).where(eq(t.points.userId, me(c).id)).orderBy(desc(t.points.createdAt)).limit(50)).map((p) => ({ id: p.id, amount: p.amount, label: p.label, at: p.createdAt.toISOString() }))))
    .get('/me/addresses', async (c) => c.json(await addressesOf(c)))
    .post('/me/addresses', async (c) => { const b = await body(c, savedAddress), u = me(c); if ((await addressesOf(c)).length >= 10) fail(409, 'full', 'You can keep up to 10 addresses. Remove one first.'); await c.get('s').db.insert(t.addresses).values({ ...b, userId: u.id }); return c.json(await addressesOf(c), 201); })
    .put('/me/addresses/:id', async (c) => { const b = await body(c, savedAddress); await c.get('s').db.update(t.addresses).set(b).where(own(c)); return c.json(await addressesOf(c)); })
    .delete('/me/addresses/:id', async (c) => { await c.get('s').db.delete(t.addresses).where(own(c)); return c.json(await addressesOf(c)); });
}
const addressesOf = async (c: Ctx) => (await c.get('s').db.select().from(t.addresses).where(eq(t.addresses.userId, me(c).id)).orderBy(t.addresses.label)).map(({ userId: _, ...a }) => a);
