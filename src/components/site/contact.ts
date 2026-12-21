import type { Settings } from '@/lib/types';

export interface ContactItem { key: string; icon: string; label: string; href?: string; external?: boolean }

export const waNumber = (s: Pick<Settings, 'whatsapp'>) => (s.whatsapp || '').replace(/\D/g, '').replace(/^0/, '94');

export function contactItems(s: Settings): ContactItem[] {
  const wa = waNumber(s);
  const out: ContactItem[] = [];
  if (s.phone) out.push({ key: 'phone', icon: '📞', label: s.phone, href: 'tel:' + s.phone.replace(/\s/g, '') });
  if (wa) out.push({ key: 'wa', icon: '💬', label: 'WhatsApp us', href: `https://wa.me/${wa}`, external: true });
  if (s.email) out.push({ key: 'email', icon: '✉️', label: s.email, href: 'mailto:' + s.email });
  if (s.address) out.push({ key: 'addr', icon: '📍', label: s.address });
  if (s.facebook && /^https?:\/\//.test(s.facebook)) out.push({ key: 'fb', icon: '👍', label: 'Facebook page', href: s.facebook, external: true });
  return out;
}
