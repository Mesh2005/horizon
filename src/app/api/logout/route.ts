import { endSession } from '@/lib/auth';
import { isSecure, ok, route } from '@/lib/http';

export const POST = route(async (req) => { await endSession(isSecure(req)); return ok({ ok: true }); });
