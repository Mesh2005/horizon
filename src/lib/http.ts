import 'server-only';
import { currentUser } from './auth';
import { NotConnected } from './db';
import type { Role, SessionUser } from './types';

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export const ok = <T>(data: T, status = 200) => Response.json(data, { status });
export const fail = (message: string, status = 400) => Response.json({ error: message }, { status });

/** Throws 401/403 unless a staff member with one of `roles` (any role if empty) is logged in. */
export async function requireUser(...roles: Role[]): Promise<SessionUser> {
  const u = await currentUser();
  if (!u) throw new HttpError(401, 'Please log in again.');
  if (roles.length && !roles.includes(u.role)) throw new HttpError(403, 'You do not have permission to do this.');
  return u;
}

export const OFFICE: Role[] = ['admin', 'office'];

export async function body<T = Record<string, unknown>>(req: Request): Promise<T> {
  try { return (await req.json()) as T; } catch { return {} as T; }
}

export const isSecure = (req: Request) => new URL(req.url).protocol === 'https:' || req.headers.get('x-forwarded-proto') === 'https';
export const clientIp = (req: Request) => (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'local';

type Ctx<P> = { params: Promise<P> };

/**
 * Wraps a route handler: blocks cross-site writes (our pages send X-Requested-With: horizon),
 * and turns thrown HttpErrors / unexpected errors into JSON responses.
 */
export function route<P = Record<string, string>>(fn: (req: Request, params: P) => Promise<Response> | Response) {
  return async (req: Request, ctx: Ctx<P>) => {
    try {
      if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.headers.get('x-requested-with') !== 'horizon') {
        return fail('Request blocked.', 403);
      }
      return await fn(req, (await ctx?.params) ?? ({} as P));
    } catch (e) {
      if (e instanceof HttpError) return fail(e.message, e.status);
      if (e instanceof NotConnected) { console.error(e.message); return fail('The database is not connected yet. Add the Supabase values to the server settings.', 503); }
      console.error(e);
      return fail('Something went wrong on the server.', 500);
    }
  };
}

/** Allow `limit` hits per `windowMs` per key (in memory). */
export function rateLimiter(limit: number, windowMs: number) {
  const hits = new Map<string, number[]>();
  return (key: string) => {
    const now = Date.now();
    const arr = (hits.get(key) || []).filter((t) => now - t < windowMs);
    if (arr.length >= limit) { hits.set(key, arr); return false; }
    arr.push(now); hits.set(key, arr);
    if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
    return true;
  };
}
