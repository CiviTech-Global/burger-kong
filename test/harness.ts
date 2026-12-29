import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { eq } from 'drizzle-orm';
import pg from 'pg';
import Stripe from 'stripe';
import type { Role } from '../src/lib/options.ts';
import { withDefaults } from '../src/lib/settings.ts';
import type { Settings } from '../src/lib/types.ts';
import { createApp } from '../src/server/app.ts';
import { openDb } from '../src/server/db.ts';
import { readEnv } from '../src/server/env.ts';
import { stripePayments, type Checkout } from '../src/server/payments.ts';
import * as t from '../src/server/schema.ts';
import { prepare, type Services } from '../src/server/services.ts';

/** With TEST_DATABASE_URL set, every boot gets a database of its own on that server. */
async function ownDatabase() {
  const server = process.env.TEST_DATABASE_URL;
  if (!server) return { url: 'memory', drop: async () => {} };
  const run = async (q: string) => { const c = new pg.Client(server); await c.connect(); await c.query(q); await c.end(); };
  const name = `kong_test_${crypto.randomUUID().replaceAll('-', '')}`, url = new URL(server); url.pathname = `/${name}`;
  await run(`create database ${name}`);
  return { url: url.href, drop: () => run(`drop database ${name}`) };
}
const SECRET = 'whsec_test_secret';
/** The real app on a real (embedded or CI) Postgres. Only outgoing email and calls to Stripe are stood in for; webhook signatures are checked for real. */
export async function boot(over: Record<string, string> = {}) {
  const own = await ownDatabase(), dir = mkdtempSync(join(tmpdir(), 'kong-'));
  const env = readEnv({ NODE_ENV: 'test', DATABASE_URL: own.url, SITE_URL: 'http://kong.test', TRUST_PROXY: 'true', MEDIA_DIR: dir, SEED_SAMPLES: 'true', ADMIN_EMAIL: 'owner@example.com', ADMIN_PASSWORD: 'a long password', STAFF_EMAIL: 'kitchen@example.com', STRIPE_SECRET_KEY: 'sk_test_x', STRIPE_WEBHOOK_SECRET: SECRET, ...over });
  const { db, close: shut } = await openDb(env), outbox: { to: string; subject: string; text: string }[] = [], till = { down: false, refunds: [] as string[], sessions: new Map<string, Checkout>() };
  const real = stripePayments(env), s: Services = { env, db, mail: { send: async (to, subject, text) => { outbox.push({ to, subject, text }); } }, pay: real && { read: real.read,
    start: async (o) => { if (till.down) throw new Error('down'); const id = `cs_${o.orderId}`; till.sessions.set(id, { state: 'open', paymentId: null, orderId: o.orderId }); return { id, url: `https://pay.test/${id}` }; },
    look: async (id) => till.sessions.get(id)!, expire: async (id) => { till.sessions.get(id)!.state = 'expired'; }, refund: async (id) => { if (till.down) throw new Error('down'); till.refunds.push(id); } } };
  await prepare(s);
  // Open all day, every day, so no test depends on when it runs.
  const settings = async (change: (s: Settings) => void) => { const [r] = await db.select().from(t.settings).where(eq(t.settings.key, 'shop')), v = withDefaults(r?.value); change(v); await db.insert(t.settings).values({ key: 'shop', value: v }).onConflictDoUpdate({ target: t.settings.key, set: { value: v } }); };
  await settings((v) => { v.hours = Array.from({ length: 7 }, () => [{ open: '00:00', close: '00:00' }]); }); await db.update(t.promos).set({ active: false }).where(eq(t.promos.id, 'smash-tuesday'));
  const app = createApp(async () => s); let people = 0;
  function client() {
    let cookie = ''; const n = ++people, ip = `10.0.${n >> 8}.${n & 255}`;
    return async (method: string, path: string, json?: unknown, headers: Record<string, string> = {}) => {
      const form = json instanceof FormData, res = await app.request(`http://kong.test/api${path}`, { method, headers: { 'x-forwarded-for': ip, ...(json !== undefined && !form ? { 'content-type': 'application/json' } : {}), ...(cookie ? { cookie } : {}), ...headers }, body: json === undefined ? undefined : form ? json : typeof json === 'string' ? json : JSON.stringify(json) });
      const set = res.headers.get('set-cookie'); if (set) cookie = set.split(';')[0]!;
      const bytes = Buffer.from(await res.arrayBuffer()); let data: any; try { data = JSON.parse(bytes.toString()); } catch { data = bytes; }
      return { status: res.status, data, headers: res.headers };
    };
  }
  const as = async (role: Role, extra: object = {}) => {
    const c = client(), email = `${role}${people}@example.com`, r = await c('POST', '/auth/register', { email, name: `A ${role}`, password: 'correct horse', ...extra }); if (r.status !== 201) throw new Error(JSON.stringify(r.data));
    if (role !== 'customer') await db.update(t.users).set({ role }).where(eq(t.users.email, email)); return Object.assign(c, { email });
  };
  const stripe = new Stripe('sk_test_x');
  const webhook = (type: string, object: object, secret = SECRET) => { const payload = JSON.stringify({ id: 'evt_1', object: 'event', type, data: { object } }); return client()('POST', '/webhooks/stripe', payload, { 'stripe-signature': stripe.webhooks.generateTestHeaderString({ payload, secret }) }); };
  return { s, db, client, as, outbox, till, webhook, settings, close: async () => { await shut(); await own.drop(); rmSync(dir, { recursive: true, force: true }); } };
}
export type Client = ReturnType<Awaited<ReturnType<typeof boot>>['client']>;
export const KING = { product: 'the-king', options: ['single', 'brioche'], slots: {}, qty: 1, note: '' }, FRIES = { product: 'fries', options: ['regular'], slots: {}, qty: 1, note: '' };
export const basket = (over: object = {}) => ({ lines: [KING], mode: 'pickup', zone: null, code: '', reward: null, ...over });
/** Asks for a price, then orders at that price, as the checkout does. */
export async function order(c: Client, over: Record<string, unknown> = {}, expected?: number) {
  const b = basket(over), q = await c('POST', '/quote', { lines: b.lines, mode: b.mode, zone: b.zone, code: b.code, reward: b.reward });
  return c('POST', '/orders', { ...b, requestKey: crypto.randomUUID(), name: 'A Person', email: 'person@example.com', phone: '+1 555 010 0000', address: b.mode === 'delivery' ? { street: '1 High Street', unit: '', city: 'Town', postcode: '12345', instructions: '' } : null, at: null, note: '', payment: 'handover', expected: expected ?? q.data.totals.total, ...over });
}
