import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { HTTPException } from 'hono/http-exception';
import { ApiError, fail, type App } from './http.ts';
import { MAX_UPLOAD } from './media.ts';
import { accountRoutes, currentUser } from './routes/account.ts';
import { adminRoutes } from './routes/admin.ts';
import { publicRoutes, webhook } from './routes/public.ts';
import { newToken, sameOrigin } from './security.ts';
import type { Services } from './services.ts';

export function createApp(get: () => Promise<Services>) {
  const app = new Hono<App>().basePath('/api');
  app.use('*', async (c, next) => {
    const id = newToken().slice(0, 12), t0 = performance.now(), s = await get();
    c.set('s', s); c.set('requestId', id); c.set('user', null); c.header('X-Request-Id', id);
    c.header('X-Content-Type-Options', 'nosniff'); c.header('X-Frame-Options', 'DENY'); c.header('Referrer-Policy', 'no-referrer'); c.header('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
    if (s.env.SITE_URL.startsWith('https:')) c.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    await next();
    // Order links are private, so only the shape of the address is logged.
    if (s.env.NODE_ENV !== 'test') console.log(JSON.stringify({ level: 'info', id, method: c.req.method, path: c.req.path.replace(/[\w-]{24,}/g, ':id'), status: c.res.status, ms: Math.round(performance.now() - t0) }));
  });
  const small = bodyLimit({ maxSize: 256 * 1024, onError: () => fail(413, 'too_large', 'That request is too large.') }), photo = bodyLimit({ maxSize: MAX_UPLOAD + 64 * 1024, onError: () => fail(413, 'too_large', 'Photos can be up to 25 MB.') });
  app.use('*', (c, next) => (c.req.method === 'POST' && /^\/api\/admin\/products\/[^/]+\/photo\/?$/.test(c.req.path) ? photo(c, next) : small(c, next)));
  app.post('/webhooks/stripe', webhook);                    // checked by its signature, so it comes before the browser checks
  app.use('*', sameOrigin);
  app.use('*', async (c, next) => { if (!c.req.path.startsWith('/api/media/')) { c.header('Cache-Control', 'no-store'); c.set('user', await currentUser(c)); } await next(); });
  app.route('/', publicRoutes()); app.route('/', accountRoutes()); app.route('/admin', adminRoutes());
  app.all('*', () => fail(404, 'not_found', 'Not found.'));
  app.onError((e, c) => {
    if (e instanceof ApiError) return c.json({ error: { code: e.code, message: e.message, ...e.extra } }, e.status);
    if (e instanceof HTTPException) return c.json({ error: { code: 'http', message: e.message } }, e.status);
    console.error(JSON.stringify({ level: 'error', id: c.get('requestId'), err: e.stack ?? String(e) }));
    return c.json({ error: { code: 'server', message: 'Something went wrong on our side. Please try again.', requestId: c.get('requestId') } }, 500);
  });
  return app;
}
