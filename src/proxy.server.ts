import { NextResponse, type NextRequest } from 'next/server';

/**
 * A fresh script password for every page, so nothing injected into the HTML can run.
 * The API stays out: Next cuts any request body that passes through here at 10 MB, which would break photo uploads.
 * It sets its own headers in src/server/app.ts.
 */
export function proxy(req: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64'), dev = process.env.NODE_ENV !== 'production', https = (process.env.SITE_URL ?? '').startsWith('https:');
  const csp = [`default-src 'self'`, `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`, `style-src 'self' 'unsafe-inline'`, `img-src 'self' data: blob:`, `font-src 'self'`, `connect-src 'self'${dev ? ' ws:' : ''}`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`].join('; ');
  const headers = new Headers(req.headers); headers.set('x-nonce', nonce); headers.set('content-security-policy', csp);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set('Content-Security-Policy', csp); res.headers.set('X-Content-Type-Options', 'nosniff'); res.headers.set('X-Frame-Options', 'DENY'); res.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  // Order links are private: never pass one on to another site.
  res.headers.set('Referrer-Policy', req.nextUrl.pathname.startsWith('/order/') ? 'no-referrer' : 'strict-origin-when-cross-origin');
  if (https) res.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  return res;
}
export const config = { matcher: ['/((?!_next/static|media/|brand/|api/).*)'] };
