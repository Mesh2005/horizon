import { binItems } from '@/lib/bin';
import { ok, requireUser, route } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const GET = route(async () => { await requireUser('admin'); return ok(await binItems()); });
