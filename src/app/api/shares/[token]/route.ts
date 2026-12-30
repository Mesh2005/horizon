import { OFFICE, ok, requireUser, route } from '@/lib/http';
import { removeShare } from '@/lib/shares';

export const DELETE = route<{ token: string }>(async (_req, { token }) => { await requireUser(...OFFICE); await removeShare(token); return ok({ ok: true }); });
