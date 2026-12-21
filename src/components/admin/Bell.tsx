'use client';
// The bell in the page header: buyers and lands that fit each other, newest first.
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { amend, api } from '@/lib/client/api';
import { ago, money, sizeLabel, titleCase } from '@/lib/util';
import type { Alerts, MatchAlert } from '@/lib/types';
import Icon from '@/components/staff/Icon';
import { useFeedback } from '@/components/staff/Feedback';
import { useApi } from '@/components/staff/Staff';
import { Ring } from '@/components/staff/bits';

const place = (m: MatchAlert) => titleCase(m.town || m.location || '');
const sayMatch = (m: MatchAlert) => `${m.land_code} fits ${m.buyer_name} (${m.pct}%)`;
const canAsk = () => typeof Notification !== 'undefined' && Notification.permission === 'default';

/** Tells staff about new matches while the admin is open. Used once, in the shell. */
export function useNewMatches(alerts: Alerts | null) {
  const { toast } = useFeedback();
  const top = useRef<number | null>(null);
  useEffect(() => {
    if (!alerts) return;
    const newest = alerts.items[0]?.id ?? 0, before = top.current;
    top.current = Math.max(newest, before ?? 0);
    if (before === null || newest <= before) return; // the first look only fills the bell
    const fresh = alerts.items.filter((m) => m.id > before);
    const text = fresh.length === 1 ? sayMatch(fresh[0]) : `${fresh.length} new matches, best: ${sayMatch([...fresh].sort((a, b) => b.pct - a.pct)[0])}`;
    toast('New match: ' + text);
    if (document.hidden && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try { const n = new Notification('Horizon: new match', { body: text, icon: '/brand/apple-icon.png', tag: 'horizon-match' }); n.onclick = () => { focus(); n.close(); }; } catch { /* phones do not allow this */ }
    }
  }, [alerts, toast]);
}

export default function Bell() {
  const { data } = useApi<Alerts>('/api/alerts');
  const [open, setOpen] = useState(false);
  const [newFrom, setNewFrom] = useState(0); // what was new when the list was opened stays marked while it is open
  const [ask, setAsk] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const items = data?.items ?? [], unread = items.filter((m) => m.id > (data?.seen ?? 0)).length;

  const toggle = () => {
    if (open) { setOpen(false); return; }
    setNewFrom(data?.seen ?? 0); setAsk(canAsk()); setOpen(true);
    const newest = items[0]?.id;
    if (newest && unread) {
      amend<Alerts>('/api/alerts', (a) => ({ ...a, seen: newest }));
      api('/api/alerts', { method: 'PUT', body: { seen: newest } }).catch(() => {});
    }
  };
  useEffect(() => {
    if (!open) return;
    const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    addEventListener('pointerdown', out); addEventListener('keydown', esc);
    return () => { removeEventListener('pointerdown', out); removeEventListener('keydown', esc); };
  }, [open]);

  return (
    <div className="bell" ref={box}>
      <button className="icon-btn" aria-label={unread ? `Notifications, ${unread} new` : 'Notifications'} aria-expanded={open} onClick={toggle}>
        <Icon name="bell" size={20} />{unread > 0 && <span className="count">{unread > 9 ? '9+' : unread}</span>}</button>
      {open && (
        <div className="bell-panel card" role="region" aria-label="Notifications">
          <h3>Buyer matches</h3>
          {items.length ? <ul>{items.map((m) => (
            <li key={m.id} className={m.id > newFrom ? 'new' : ''}>
              <Ring pct={m.pct} />
              <div><p><Link href={`/admin/buyers/${m.buyer_id}`} onClick={() => setOpen(false)}>{m.buyer_name}</Link> wants land like <Link href={`/admin/lands/${m.land_id}`} onClick={() => setOpen(false)}>{m.land_code}{place(m) && ` in ${place(m)}`}</Link></p>
                <small>{[m.total_price != null && money(m.total_price), m.total_perches != null && sizeLabel(m.total_perches), ago(m.created_at)].filter(Boolean).join(' · ')}</small></div>
              {m.buyer_phone && <a className="icon-btn" href={`tel:${m.buyer_phone.replace(/\s/g, '')}`} aria-label={`Call ${m.buyer_name}`}><Icon name="phone" size={16} /></a>}
            </li>))}</ul>
            : <p className="muted small">No matches yet. When you add a land or a buyer, the ones that fit each other appear here.</p>}
          {ask && <button className="btn btn-line btn-sm" onClick={() => Notification.requestPermission().then(() => setAsk(canAsk())).catch(() => setAsk(false))}>Also alert me on this computer</button>}
        </div>)}
    </div>
  );
}
