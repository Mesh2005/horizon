'use client';
// Finds any land, buyer, inquiry or phone number from every page. Opens with Ctrl+K or the search button.
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { money, phoneKey, sizeLabel, titleCase } from '@/lib/util';
import type { Buyer, Inquiry, LandRow } from '@/lib/types';
import Icon from '@/components/staff/Icon';
import Modal from '@/components/staff/Modal';
import { useApi } from '@/components/staff/Staff';

interface Hit { key: string; icon: string; title: string; sub: string; href: string }

export default function QuickSearch({ open, setOpen }: { open: boolean; setOpen: (o: boolean) => void }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && !document.querySelector('dialog[open]')) { e.preventDefault(); setOpen(true); } };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [setOpen]);
  return <Modal open={open} onClose={() => setOpen(false)} className="modal palette">{open && <Search close={() => setOpen(false)} />}</Modal>;
}

function Search({ close }: { close: () => void }) {
  const { data: lands } = useApi<LandRow[]>('/api/lands');
  const { data: buyers } = useApi<Buyer[]>('/api/buyers');
  const { data: inquiries } = useApi<Inquiry[]>('/api/inquiries');
  const router = useRouter();
  const [q, setQ] = useState('');
  const [at, setAt] = useState(0);
  const hits = useMemo<Hit[]>(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean), digits = q.replace(/\D/g, ''), phone = digits.length >= 5 && !/[a-z]/i.test(q) ? digits.length >= 9 ? phoneKey(digits) : digits.replace(/^0/, '') : '';
    if (!words.length) return [];
    const fits = (text: (string | null | undefined)[], tel?: string | null) => {
      const hay = text.join(' ').toLowerCase();
      return words.every((w) => hay.includes(w)) || (!!phone && !!tel && tel.split(/[/,]/).some((p) => p.replace(/\D/g, '').includes(phone)));
    };
    const best = (code: string) => (code.toLowerCase() === words[0] ? 0 : 1);
    return [
      ...(lands || []).filter((l) => fits([l.land_code, l.town, l.location, l.city, l.road_facing, l.owner_name, l.owner_phone], l.owner_phone)).sort((a, b) => best(a.land_code) - best(b.land_code)).slice(0, 8)
        .map((l) => ({ key: 'l' + l.id, icon: 'land', title: `${l.land_code}, ${titleCase(l.town || l.location || 'unknown area')}`, sub: [sizeLabel(l.total_perches), l.total_price ? money(l.total_price) : 'No price', l.status].join(' · '), href: `/admin/lands/${l.id}` })),
      ...(buyers || []).filter((b) => fits([b.name, b.phone, b.email, b.areas], b.phone)).slice(0, 6)
        .map((b) => ({ key: 'b' + b.id, icon: 'buyer', title: b.name, sub: ['Buyer', b.phone, b.budget_max ? `up to ${money(b.budget_max)}` : ''].filter(Boolean).join(' · '), href: `/admin/buyers/${b.id}` })),
      ...(inquiries || []).filter((i) => fits([i.name, i.phone, i.area, i.land_code], i.phone)).slice(0, 5)
        .map((i) => ({ key: 'i' + i.id, icon: 'inbox', title: i.name || 'Land owner', sub: ['Website inquiry', i.area, i.status].filter(Boolean).join(' · '), href: `/admin/inquiries?show=${i.status}` })),
    ];
  }, [q, lands, buyers, inquiries]);
  const go = (h?: Hit) => { if (h) { close(); router.push(h.href); } };
  return <>
    <div className="palette-in"><Icon name="search" size={19} />
      <input autoFocus type="search" aria-label="Search everything" placeholder="Land ID, area, buyer or phone number" value={q} autoComplete="off" onChange={(e) => { setQ(e.target.value); setAt(0); }}
        onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); setAt((n) => Math.min(n + 1, hits.length - 1)); } if (e.key === 'ArrowUp') { e.preventDefault(); setAt((n) => Math.max(n - 1, 0)); } if (e.key === 'Enter') go(hits[at]); }} />
      <button className="icon-btn" aria-label="Close" onClick={close}><Icon name="x" /></button></div>
    <ul className="palette-list" aria-label="Results">{hits.map((h, i) => (
      <li key={h.key}><button className={i === at ? 'on' : ''} onPointerMove={() => setAt(i)} onClick={() => go(h)}><Icon name={h.icon} size={19} /><span><b>{h.title}</b><small>{h.sub}</small></span></button></li>))}
      {!!q.trim() && !hits.length && <li className="palette-none">Nothing found for “{q}”.</li>}
      {!q.trim() && <li className="palette-none">Type to search lands, buyers and inquiries.</li>}</ul>
  </>;
}
