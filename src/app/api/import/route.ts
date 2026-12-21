import { fail, ok, requireUser, route } from '@/lib/http';
import { importRows, parseCSV } from '@/lib/importer';

// Import from the Google Sheet (CSV download of the Lands tab).
export const POST = route(async (req) => {
  const u = await requireUser('admin');
  const form = await req.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof File)) return fail('Choose the CSV file first.');
  if (file.size > 5 * 1024 * 1024) return fail('The file is too large (max 5 MB).');
  return ok(await importRows(parseCSV(await file.text()), { userId: u.id, seesOwner: u.super, updateExisting: form!.get('update_existing') === '1' }));
});
