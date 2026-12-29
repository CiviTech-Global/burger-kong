import Stripe from 'stripe';
import type { Env } from './env.ts';

export interface Checkout { state: 'open' | 'paid' | 'expired'; paymentId: string | null; orderId: string | null }
/** Card payments. The card itself is only ever typed on the provider's page, so no card data reaches this server. */
export interface Payments {
  start(o: { orderId: string; number: number; total: number; currency: string; email: string; back: string; cancel: string }): Promise<{ id: string; url: string }>;
  look(checkoutId: string): Promise<Checkout>;
  expire(checkoutId: string): Promise<void>;
  /** `key` makes a repeated request refund once. */
  refund(paymentId: string, key: string): Promise<void>;
  /** Checks the signature, and throws when it is wrong. */
  read(raw: string, signature: string): { checkoutId: string; checkout: Checkout } | null;
}
const view = (s: Stripe.Checkout.Session): Checkout => ({ state: s.payment_status === 'paid' ? 'paid' : s.status === 'expired' ? 'expired' : 'open', paymentId: typeof s.payment_intent === 'string' ? s.payment_intent : (s.payment_intent?.id ?? null), orderId: s.client_reference_id });

export function stripePayments(env: Pick<Env, 'STRIPE_SECRET_KEY' | 'STRIPE_WEBHOOK_SECRET'>): Payments | null {
  if (!env.STRIPE_SECRET_KEY) return null;
  const stripe = new Stripe(env.STRIPE_SECRET_KEY, { timeout: 15_000, maxNetworkRetries: 2 });
  return {
    async start(o) {
      const s = await stripe.checkout.sessions.create({
        mode: 'payment', client_reference_id: o.orderId, customer_email: o.email, success_url: o.back, cancel_url: o.cancel, expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
        line_items: [{ quantity: 1, price_data: { currency: o.currency.toLowerCase(), unit_amount: o.total, product_data: { name: `BURGER KONG! order ${o.number}` } } }],
      }, { idempotencyKey: `checkout-${o.orderId}` });
      if (!s.url) throw new Error('The payment page has no address');
      return { id: s.id, url: s.url };
    },
    look: async (id) => view(await stripe.checkout.sessions.retrieve(id)),
    expire: async (id) => { await stripe.checkout.sessions.expire(id); },
    refund: async (payment_intent, idempotencyKey) => { await stripe.refunds.create({ payment_intent }, { idempotencyKey }); },
    read(raw, signature) {
      const e = stripe.webhooks.constructEvent(raw, signature, env.STRIPE_WEBHOOK_SECRET);
      if (!['checkout.session.completed', 'checkout.session.async_payment_succeeded', 'checkout.session.expired'].includes(e.type)) return null;
      const s = e.data.object as Stripe.Checkout.Session;
      return { checkoutId: s.id, checkout: view(s) };
    },
  };
}
