import { count, eq } from 'drizzle-orm';
import { openDb, type Db } from './db.ts';
import { readEnv, type Env } from './env.ts';
import { smtpMailer, type Mailer } from './mail.ts';
import { stripePayments, type Payments } from './payments.ts';
import * as t from './schema.ts';
import { hashPassword, referralCode } from './security.ts';
import { seedSamples } from './seed.ts';

export interface Services { env: Env; db: Db; mail: Mailer | null; pay: Payments | null }

/** Brings an empty database to a usable state. Safe to run every time. */
export async function prepare({ env, db }: Pick<Services, 'env' | 'db'>) {
  if (env.SEED_SAMPLES) await seedSamples(db);
  if (env.ADMIN_EMAIL) {
    const [n] = await db.select({ n: count() }).from(t.users).where(eq(t.users.role, 'owner'));
    if (!n!.n) await db.insert(t.users).values({ email: env.ADMIN_EMAIL, name: 'Owner', role: 'owner', referral: referralCode(), passwordHash: await hashPassword(env.ADMIN_PASSWORD) }).onConflictDoNothing();
  }
}
const held = globalThis as unknown as { kong?: Promise<Services> };
/** One set of connections for the whole process, shared by pages and the API, and kept across reloads in development. */
export function services(): Promise<Services> {
  return (held.kong ??= (async () => {
    const env = readEnv(), { db } = await openDb(env), s: Services = { env, db, mail: smtpMailer(env), pay: stripePayments(env) };
    await prepare(s);
    console.log(JSON.stringify({ level: 'info', msg: 'ready', email: !!s.mail, cards: !!s.pay, samples: env.SEED_SAMPLES }));
    return s;
  })().catch((e) => { held.kong = undefined; throw e; }));
}
