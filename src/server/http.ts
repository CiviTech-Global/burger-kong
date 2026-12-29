import type { Context } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import type { z } from 'zod';
import { can, isStaff, type Permission, type Role } from '../lib/options.ts';
import type { Services } from './services.ts';

export interface User { id: string; email: string; name: string; phone: string; role: Role }
export type App = { Variables: { s: Services; user: User | null; requestId: string } };
export type Ctx = Context<App>;

export class ApiError extends HTTPException {
  code: string; extra?: object;
  constructor(status: ContentfulStatusCode, code: string, message: string, extra?: object) { super(status, { message }); this.code = code; this.extra = extra; }
}
export function fail(status: ContentfulStatusCode, code: string, message: string, extra?: object): never { throw new ApiError(status, code, message, extra); }

/** Parses a JSON body, or answers 422 with one message per field. */
export async function body<T extends z.ZodType>(c: Ctx, schema: T): Promise<z.infer<T>> {
  const raw = await c.req.json().catch(() => fail(400, 'bad_json', 'The request body is not valid JSON.'));
  const r = schema.safeParse(raw);
  if (r.success) return r.data;
  const fields: Record<string, string> = {};
  for (const i of r.error.issues) fields[i.path.join('.') || '_'] ??= i.message;
  fail(422, 'invalid', Object.values(fields)[0]!, { fields });
}
export const me = (c: Ctx) => c.get('user') ?? fail(401, 'signed_out', 'Sign in to continue.');
export function allow(c: Ctx, p: Permission) { const u = me(c); return can(u.role, p) ? u : fail(403, 'forbidden', 'Your account doesn’t have access to this.'); }
export function staff(c: Ctx) { const u = me(c); return isStaff(u.role) ? u : fail(403, 'forbidden', 'Your account doesn’t have access to this.'); }
export const uuidParam = (c: Ctx, name = 'id') => { const v = c.req.param(name) ?? ''; return /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v) ? v : fail(404, 'not_found', 'Not found.'); };
/** Postgres error code, wherever the driver put it. */
export const pgCode = (e: unknown): string | undefined => (e as { code?: string })?.code?.match(/^[0-9A-Z]{5}$/)?.[0] ?? ((e as { cause?: unknown })?.cause ? pgCode((e as { cause: unknown }).cause) : undefined);
