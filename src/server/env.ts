import { z } from 'zod';

const flag = z.stringbool().default(false);
const Env = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  /** postgres://... or, for development and tests, a folder path or "memory" for the embedded database. */
  DATABASE_URL: z.string().default('.data/pg'),
  SITE_URL: z.url().default('http://localhost:3000').transform((u) => u.replace(/\/$/, '')),
  /** Set to true only behind a proxy that sets X-Forwarded-For itself. */
  TRUST_PROXY: flag,
  /** Uploaded food photos. Put this on a volume that is backed up. */
  MEDIA_DIR: z.string().default('.data/media'),
  /** Fills an empty database with the marked sample menu. */
  SEED_SAMPLES: flag,
  /** Creates the owner, once, when there isn't one. */
  ADMIN_EMAIL: z.string().default('').transform((s) => s.trim().toLowerCase()), ADMIN_PASSWORD: z.string().default(''),
  SMTP_URL: z.string().default(''), MAIL_FROM: z.string().default('BURGER KONG! <no-reply@localhost>'),
  /** Where new orders are announced. They always appear on the kitchen board too. */
  STAFF_EMAIL: z.string().default(''),
  /** Card payments. Without both, the site offers paying on pickup or delivery only. */
  STRIPE_SECRET_KEY: z.string().default(''), STRIPE_WEBHOOK_SECRET: z.string().default(''),
}).superRefine((e, ctx) => {
  if (e.NODE_ENV === 'production' && !e.DATABASE_URL.startsWith('postgres') && process.env.ALLOW_EMBEDDED_DB !== 'true') ctx.addIssue({ code: 'custom', message: 'Production needs a postgres:// DATABASE_URL' });
  if (e.ADMIN_EMAIL && e.ADMIN_PASSWORD.length < 10) ctx.addIssue({ code: 'custom', message: 'ADMIN_PASSWORD needs at least 10 characters' });
  if (!!e.STRIPE_SECRET_KEY !== !!e.STRIPE_WEBHOOK_SECRET) ctx.addIssue({ code: 'custom', message: 'Set both STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET, or neither' });
});
export type Env = z.infer<typeof Env>;
export function readEnv(source: Record<string, string | undefined> = process.env): Env {
  const r = Env.safeParse(source);
  if (!r.success) throw new Error(`Bad configuration:\n${z.prettifyError(r.error)}`);
  return r.data;
}
