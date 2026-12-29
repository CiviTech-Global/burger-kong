import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { sql } from 'drizzle-orm';
import { drizzle as pgDrizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { migrate as pgMigrate } from 'drizzle-orm/node-postgres/migrator';
import type { Env } from './env.ts';
import * as schema from './schema.ts';

export type Db = NodePgDatabase<typeof schema>;
const migrationsFolder = join(process.cwd(), 'migrations'), casing = 'snake_case' as const;

/** Opens Postgres, or an embedded Postgres (PGlite) when DATABASE_URL isn't a postgres:// address. */
export async function openDb(env: Env): Promise<{ db: Db; close: () => Promise<void> }> {
  if (env.DATABASE_URL.startsWith('postgres')) {
    const { default: pg } = await import('pg');
    const pool = new pg.Pool({ connectionString: env.DATABASE_URL, max: 10 });
    pool.on('error', (e) => console.error(JSON.stringify({ level: 'error', msg: 'database connection lost', err: e.message })));
    const db = pgDrizzle(pool, { schema, casing });
    await pgMigrate(db, { migrationsFolder });
    return { db, close: () => pool.end() };
  }
  const [{ PGlite }, { drizzle }, { migrate }] = await Promise.all([import('@electric-sql/pglite'), import('drizzle-orm/pglite'), import('drizzle-orm/pglite/migrator')]);
  const memory = env.DATABASE_URL === 'memory';
  if (!memory) mkdirSync(env.DATABASE_URL, { recursive: true });
  const client = memory ? new PGlite() : new PGlite(env.DATABASE_URL), db = drizzle(client, { schema, casing });
  await migrate(db, { migrationsFolder });
  return { db: db as unknown as Db, close: () => client.close() };
}
export const ping = (db: Db) => db.execute(sql`select 1`);
