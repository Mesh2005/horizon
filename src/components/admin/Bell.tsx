'use client';
// The bell in the page header: buyers and lands that fit each other, newest first.
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { amend, api } from '@/lib/client/api';
import { ago, money, sizeLabel, titleCase } from '@/lib/util';
import type { Alerts, InquiryAlert, MatchAlert } from '@/lib/types';
import Icon from '@/components/staff/Icon';
import { useFeedback } from '@/components/staff/Feedback';
import { useApi } from '@/components/staff/Staff';
import { Ring } from '@/components/staff/bits';

const place = (m: MatchAlert) => titleCase(m.town || m.location || '');
const sayMatch = (m: MatchAlert) => `${m.land_code} fits ${m.buyer_name} (${m.pct}%)`;
const canAsk = () => typeof Notification !== 'undefined' && Notification.permission === 'default';

const KIND = { sell: 'wants to sell land', buy: 'is looking for land', listing: 'asked about a land', contact: 'sent a question' };
const sayNews = (i: InquiryAlert) => `${i.name || 'A land owner'} ${i.kind === 'listing' && i.land_code ? `asked about ${i.land_code}` : KIND[i.kind]}${i.area ? ` (${i.area})` : ''}`;

/** Shows a message on the page, and on the computer when staff look at another window. */
function popUp(title: string, text: string, tag: string) {
  if (!document.hidden || typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  try { const n = new Notification(title, { body: text, icon: '/brand/apple-icon.png', tag }); n.onclick = () => { focus(); n.close(); }; } catch { /* phones do not allow this */ }
}

/** Tells staff about new matches and website inquiries while the admin is open. Used once, in the shell. */
export function useNews(alerts: Alerts | null) {
  const { toast } = useFeedback();
  const top = useRef<number | null>(null), topNews = useRef<number | null>(null);
  useEffect(() => {
    if (!alerts) return;
    const newest = alerts.news[0]?.id ?? 0, before = topNews.current;
    topNews.current = Math.max(newest, before ?? 0);
    if (before === null || newest <= before) return;
    const fresh = alerts.news.filter((i) => i.id > before), text = fresh.length === 1 ? sayNews(fresh[0]) : `${fresh.length} new website inquiries`;
    toast('New inquiry: ' + text);
    popUp('Horizon: new inquiry', text, 'horizon-inquiry');
  }, [alerts, toast]);
  useEffect(() => {
    if (!alerts) return;
    const newest = alerts.items[0]?.id ?? 0, before = top.current;
    top.current = Math.max(newest, before ?? 0);
    if (before === null || newest <= before) return; // the first look only fills the bell
    const fresh = alerts.items.filter((m) => m.id > before);
    const text = fresh.length === 1 ? sayMatch(fresh[0]) : `${fresh.length} new matches, best: ${sayMatch([...fresh].sort((a, b) => b.pct - a.pct)[0])}`;
    toast('New match: ' + text);
    popUp('Horizon: new match', text, 'horizon-match');
  }, [alerts, toast]);
}

export default function Bell() {
  const { data } = useApi<Alerts>('/api/alerts');
  const [open, setOpen] = useState(false);
  const [newFrom, setNewFrom] = useState(0); // what was new when the list was opened stays marked while it is open
  const [ask, setAsk] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const items = data?.items ?? [], news = data?.news ?? [], matches = items.filter((m) => m.id > (data?.seen ?? 0)).length;

  const unread = matches + (data?.inquiries ?? 0);

  const toggle = () => {
    if (open) { setOpen(false); return; }
    setNewFrom(data?.seen ?? 0); setAsk(canAsk()); setOpen(true);
    const newest = items[0]?.id;
    if (newest && matches) {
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
          {news.length > 0 && <><h3>New website inquiries</h3>
            <ul>{news.slice(0, 5).map((i) => <li key={i.id} className="new"><span className="task-kind call"><Icon name="inbox" size={16} /></span><div><p><Link href="/admin/inquiries" onClick={() => setOpen(false)}>{sayNews(i)}</Link></p><small>{ago(i.created_at)}</small></div></li>)}</ul></>}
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
