import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import type { MiddlewareHandler } from 'hono';
import { fail, type App, type Ctx } from './http.ts';

const N = 2 ** 16, r = 8, p = 1, LEN = 32;
const derive = (pw: string, salt: Buffer) => new Promise<Buffer>((ok, no) => scryptCb(pw.normalize('NFKC'), salt, LEN, { N, r, p, maxmem: 256 * N * r }, (e, k) => (e ? no(e) : ok(k))));
export async function hashPassword(pw: string) { const salt = randomBytes(16); return `${salt.toString('base64url')}.${(await derive(pw, salt)).toString('base64url')}`; }
let dummy: Promise<string> | undefined;
/** Takes the same time whether or not the account exists. */
export async function checkPassword(pw: string, stored: string | undefined) {
  const [salt, key] = (stored ?? (await (dummy ??= hashPassword(randomBytes(12).toString('hex'))))).split('.').map((s) => Buffer.from(s, 'base64url')) as [Buffer, Buffer];
  return timingSafeEqual(await derive(pw, salt), key) && stored !== undefined;
}
export const newToken = () => randomBytes(32).toString('base64url');
export const sha = (s: string) => createHash('sha256').update(s).digest('hex');

/** Without a trusted proxy the address can't be known here, so everyone shares one (larger) allowance. */
export const clientIp = (c: Ctx) => (c.get('s').env.TRUST_PROXY ? c.req.header('x-forwarded-for')?.split(',').at(-1)?.trim() : undefined) ?? 'shared';
/** Fixed-window limiter held in memory: right for one server. Use a shared store before running several. */
export function limiter(max: number, windowMs: number) {
  const hits = new Map<string, { n: number; until: number }>();
  return (key: string) => {
    const now = Date.now();
    if (hits.size > 10_000) for (const [k, v] of hits) if (v.until < now) hits.delete(k);
    const h = hits.get(key), cap = key.startsWith('shared') ? max * 20 : max;
    if (!h || h.until < now) { hits.set(key, { n: 1, until: now + windowMs }); return; }
    if (++h.n > cap) fail(429, 'too_many', 'Too many attempts. Wait a few minutes and try again.');
  };
}
/** Refuses state changes that a browser says came from another site. */
export const sameOrigin: MiddlewareHandler<App> = async (c, next) => {
  if (!['GET', 'HEAD', 'OPTIONS'].includes(c.req.method)) {
    const origin = c.req.header('origin'), { env } = c.get('s');
    if (origin && origin !== new URL(env.SITE_URL).origin && !(env.NODE_ENV !== 'production' && URL.canParse(origin) && new URL(origin).host === c.req.header('host'))) fail(403, 'bad_origin', 'This request came from another site.');
  }
  await next();
};
/** Easy to read aloud: no 0, O, 1, I or L. */
export const referralCode = () => { const set = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; return `KONG${[...randomBytes(6)].map((b) => set[b % set.length]).join('')}`; };
