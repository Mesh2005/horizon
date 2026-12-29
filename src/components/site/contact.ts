import type { Settings } from '@/lib/types';
import { phones, waLink } from '@/lib/util';

export interface ContactItem { key: string; icon: string; label: string; href?: string; external?: boolean }

export const waNumber = (s: Pick<Settings, 'whatsapp'>) => waLink(s.whatsapp)?.slice('https://wa.me/'.length) ?? '';

export function contactItems(s: Settings): ContactItem[] {
  const wa = waNumber(s);
  const out: ContactItem[] = [];
  phones(s.phone).forEach((p, i) => out.push({ key: `phone${i}`, icon: '📞', label: p, href: 'tel:' + p.replace(/\s/g, '') })); // several are separated with /
  if (wa) out.push({ key: 'wa', icon: '💬', label: 'WhatsApp us', href: `https://wa.me/${wa}`, external: true });
  if (s.email) out.push({ key: 'email', icon: '✉️', label: s.email, href: 'mailto:' + s.email });
  if (s.address) out.push({ key: 'addr', icon: '📍', label: s.address });
  if (s.facebook && /^https?:\/\//.test(s.facebook)) out.push({ key: 'fb', icon: '👍', label: 'Facebook page', href: s.facebook, external: true });
  return out;
}
