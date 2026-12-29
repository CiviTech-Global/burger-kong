import { BASE } from './site.ts';
export class ApiFailure extends Error { fields: Record<string, string>; status: number; code: string; constructor(status: number, code: string, message: string, fields: Record<string, string> = {}) { super(message); this.status = status; this.code = code; this.fields = fields; } }
export async function api<T = unknown>(path: string, method = 'GET', body?: unknown): Promise<T> {
  let res: Response;
  try { res = await fetch(`${BASE}/api${path}`, { method, credentials: 'same-origin', ...(body instanceof FormData ? { body } : body !== undefined ? { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } } : {}) }); } catch { throw new ApiFailure(0, 'offline', 'We couldn’t reach the site. Check your connection and try again.'); }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiFailure(res.status, data?.error?.code ?? 'http', data?.error?.message ?? 'Something went wrong. Please try again.', data?.error?.fields);
  return data as T;
}
