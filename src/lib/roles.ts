import 'server-only';
import { HttpError } from './http';
import type { Role } from './types';

export const ROLES: Role[] = ['admin', 'office', 'field', 'partner'];

/** An online database that has not been updated yet does not accept the partner role. */
export async function savingRole<T>(role: Role, save: () => Promise<T>): Promise<T> {
  try { return await save(); } catch (e) {
    if (role === 'partner' && /check constraint/i.test((e as Error).message)) throw new HttpError(400, 'The database needs an update before partners can be added. Run "npm run update-database".');
    throw e;
  }
}
