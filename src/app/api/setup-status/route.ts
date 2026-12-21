import { one, onVercel } from '@/lib/db';
import { ok, route } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const GET = route(async () => ok({ needsSetup: !onVercel && (await one<{ n: number }>('SELECT COUNT(*) AS n FROM users'))!.n === 0 }));
