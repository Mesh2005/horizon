import 'server-only';
import { currentUser } from './auth';
import { connectionProblem } from './db';
import { isQuiet, markChange } from './changes';
import type { Role, SessionUser } from './types';

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export const ok = <T>(data: T, status = 200) => Response.json(data, { status });
export const fail = (message: string, status = 400) => Response.json({ error: message }, { status });

/** Everyone who works at Horizon. Partners are outside firms and are never part of this. */
export const STAFF: Role[] = ['admin', 'office', 'field'];

/** Throws 401/403 unless someone with one of `roles` is logged in. Without roles it means all staff, so a new route is closed to partners until it names them. */
export async function requireUser(...roles: Role[]): Promise<SessionUser> {
  const u = await currentUser();
  if (!u) throw new HttpError(401, 'Please log in again.');
  if (!(roles.length ? roles : STAFF).includes(u.role)) throw new HttpError(403, 'You do not have permission to do this.');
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
      const res = await fn(req, (await ctx?.params) ?? ({} as P));
      if (res.ok && !['GET', 'HEAD', 'OPTIONS'].includes(req.method) && !isQuiet(new URL(req.url).pathname)) await markChange();
      return res;
    } catch (e) {
      if (e instanceof HttpError) return fail(e.message, e.status);
      const why = connectionProblem(e);
      if (why) { console.error('Database:', why); return fail(`The database is not connected. ${why}`, 503); }
      console.error(e);
      const code = (e as { code?: unknown } | null)?.code; // a short code such as 57014 helps to find the cause and reveals nothing
      return fail('Something went wrong on the server.' + (typeof code === 'string' && /^[A-Z0-9_]{3,40}$/.test(code) ? ` (${code})` : ''), 500);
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
