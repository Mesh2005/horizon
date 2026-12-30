'use client';
// For partner firms: the lands that are still available, to look at only. Nothing on this page can change anything, and the server refuses it too.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, ApiError } from '@/lib/client/api';
import { loggedOutHere, mayStay } from '@/lib/client/login';
import { money, phones, sizeLabel, waLink } from '@/lib/util';
import type { PublicLand, SessionUser, Settings } from '@/lib/types';
import FeedbackProvider, { useFeedback } from '@/components/staff/Feedback';
import Icon from '@/components/staff/Icon';
import Login from '@/components/staff/Login';
import Modal, { ModalHead } from '@/components/staff/Modal';
import { Empty, Negotiable, Skeleton, Spinner } from '@/components/staff/bits';

type Contact = Pick<Settings, 'phone' | 'whatsapp'>;

export default function PartnerPage() {
  const [me, setMe] = useState<SessionUser | null | undefined>(undefined);
  const load = useCallback(async () => { try { setMe(await api<SessionUser>('/api/me')); } catch { setMe(null); } }, []);
  useEffect(() => { mayStay().then((yes) => (yes ? load() : setMe(null))); }, [load]);
  const out = useCallback(() => { loggedOutHere(); setMe(null); }, []);
  if (me === undefined) return <Spinner big />;
  if (!me) return <Login appName="Horizon Partners" subtitle="See the lands we have available now." onDone={load} />;
  return <FeedbackProvider><Lands me={me} onOut={out} /></FeedbackProvider>;
}

const place = (l: PublicLand) => [...new Set([l.town, l.city])].filter(Boolean).join(', ') || 'Kurunegala area';
const price = (l: PublicLand) => (l.total_price == null ? 'Ask for the price' : money(l.total_price));
const Status = ({ l }: { l: PublicLand }) => <span className={`pill ${l.status === 'Available' ? 'ok' : 'st-negotiating'}`}>{l.status}</span>;
const SORTS = { new: 'Newest first', low: 'Lowest price', high: 'Highest price', big: 'Largest', small: 'Smallest' };

function Lands({ me, onOut }: { me: SessionUser; onOut: () => void }) {
  const [lands, setLands] = useState<PublicLand[] | null>(null);
  const [error, setError] = useState('');
  const [contact, setContact] = useState<Contact | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [f, setF] = useState({ q: '', road: '', type: '', size: '', sort: 'new' as keyof typeof SORTS });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));

  // Brings the list up to date every 15 seconds, and at once when they come back to this tab
  useEffect(() => {
    const look = () => { if (!document.hidden) api<PublicLand[]>('/api/partner/lands').then((l) => { setLands(l); setError(''); }).catch((e: Error) => { if (e instanceof ApiError && e.status === 401) onOut(); else setError(e.message); }); };
    look();
    api<Contact>('/api/public/settings').then(setContact).catch(() => {});
    const t = setInterval(look, 15000);
    document.addEventListener('visibilitychange', look);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', look); };
  }, [onOut]);

  const all = lands ?? [], options = (k: 'road' | 'property_type') => [...new Set(all.map((l) => l[k]).filter((x): x is string => !!x))].sort();
  const shown = useMemo(() => {
    const words = f.q.toLowerCase().split(/\s+/).filter(Boolean), [min, max] = f.size.split('-').map(Number);
    const end = (n: number | null) => n ?? (f.sort === 'low' || f.sort === 'small' ? Infinity : -Infinity); // lands without a number go last
    return (lands ?? []).filter((l) => {
      const text = [l.code, l.title, l.town, l.city, l.road, l.property_type, ...l.selling_points].join(' ').toLowerCase();
      return words.every((w) => text.includes(w)) && (!f.road || l.road === f.road) && (!f.type || l.property_type === f.type)
        && (!f.size || (l.perches != null && l.perches >= min && (!max || l.perches < max)));
    }).sort((a, b) => (f.sort === 'low' ? end(a.total_price) - end(b.total_price) : f.sort === 'high' ? end(b.total_price) - end(a.total_price)
      : f.sort === 'big' ? end(b.perches) - end(a.perches) : f.sort === 'small' ? end(a.perches) - end(b.perches) : 0) || 0);
  }, [lands, f]);
  const land = all.find((l) => l.code === code);

  return <>
    <header className="p-head"><div>
      <img src="/brand/horizon-logo-light.svg" alt="Horizon" height={34} />
      <span className="who">{me.name}</span>
      <button className="btn btn-sm" onClick={() => { api('/api/logout', { method: 'POST' }).catch(() => {}).finally(onOut); }}><Icon name="out" size={16} />Log out</button>
    </div></header>
    <main className="p-main">
      <h1>Available lands</h1>
      <p className="muted" role="status">{lands ? (shown.length === all.length ? `${all.length} ${all.length === 1 ? 'land' : 'lands'}` : `${shown.length} of ${all.length} lands`) : 'Loading'}</p>
      <div className="p-filters">
        <input className="input" type="search" aria-label="Search" placeholder="Search town, road or land ID" value={f.q} onChange={set('q')} />
        <select className="input" aria-label="Road" value={f.road} onChange={set('road')}><option value="">Any road</option>{options('road').map((x) => <option key={x}>{x}</option>)}</select>
        <select className="input" aria-label="Type" value={f.type} onChange={set('type')}><option value="">Any type</option>{options('property_type').map((x) => <option key={x}>{x}</option>)}</select>
        <select className="input" aria-label="Size" value={f.size} onChange={set('size')}><option value="">Any size</option><option value="0-20">Under 20 perches</option><option value="20-80">20 to 80 perches</option><option value="80-160">80 to 160 perches</option><option value="160-0">1 acre and more</option></select>
        <select className="input" aria-label="Order" value={f.sort} onChange={set('sort')}>{Object.entries(SORTS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
      </div>
      {error && <p className="err-msg" role="alert">{error}</p>}
      {!lands ? !error && <Skeleton /> : !shown.length ? <Empty card title={all.length ? 'No lands match' : 'No lands available right now'}>{all.length ? 'Try a different search.' : 'New lands appear here as soon as we add them.'}</Empty>
        : <div className="p-grid">{shown.map((l) => <button key={l.code} className="card p-card" onClick={() => setCode(l.code)}>
          <span className="p-pic">{l.photos[0] ? <img src={`${l.photos[0]}?w=480`} alt="" loading="lazy" /> : <span>{sizeLabel(l.perches, true) || 'No photo yet'}</span>}</span>
          <span className="p-text"><span className="p-row"><span className="small muted">{l.code}</span><Status l={l} /></span><b>{l.title}</b>
            <span className="small muted">{[place(l), l.road].filter(Boolean).join(', ')}</span>
            <span className="p-price">{price(l)} <Negotiable l={l} /></span>
            <span className="small muted">{[l.photos[0] && sizeLabel(l.perches, true), l.price_per_perch && `${money(l.price_per_perch)} per perch`].filter(Boolean).join(', ')}</span></span>
        </button>)}</div>}
    </main>
    <Modal open={!!land} onClose={() => setCode(null)}>{land && <Details l={land} contact={contact} onClose={() => setCode(null)} />}</Modal>
  </>;
}

function Details({ l, contact, onClose }: { l: PublicLand; contact: Contact | null; onClose: () => void }) {
  const { viewPhotos } = useFeedback();
  const facts: [string, string | null | false][] = [['Size', sizeLabel(l.perches, true)], ['Price per perch', !!l.price_per_perch && money(l.price_per_perch, false)], ['Type', l.property_type], ['Deed', l.deed_type],
    ['Road', l.road], ['To Kurunegala', l.distance_km != null && `${l.distance_km} km`], ...l.checks.map((c): [string, string] => [c.title, c.state === 'done' ? 'Checked' : 'In progress'])];
  const wa = waLink(contact?.whatsapp, `Hello, I would like to know more about land ${l.code} (${l.title}).`);
  return <>
    <ModalHead title={l.code} onClose={onClose} />
    <div className="modal-body p-detail">
      {l.photos.length > 0 && <div className="photo-grid">{l.photos.map((p, i) => <button key={p} className="photo" aria-label={`Open photo ${i + 1}`} onClick={() => viewPhotos(l.photos.map((src) => ({ src })), i)}><img src={`${p}?w=480`} alt="" /></button>)}</div>}
      <div><h2>{l.title}</h2><p className="muted">{place(l)}</p></div>
      <div className="p-price big">{price(l)} <Negotiable l={l} /> <Status l={l} /></div>
      <dl>{facts.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      {l.selling_points.length > 0 && <div className="chips">{l.selling_points.map((s) => <span key={s} className="pill plain">{s}</span>)}</div>}
      {l.description && <p className="p-about">{l.description}</p>}
      <p className="small muted">For the exact place and the papers, contact us and give the land ID {l.code}.</p>
    </div>
    {(contact?.phone || wa) && <div className="modal-foot">
      {phones(contact?.phone).map((p) => <a key={p} className="btn btn-line" href={`tel:${p.replace(/\s/g, '')}`}><Icon name="phone" size={16} />{p}</a>)}
      {wa && <a className="btn btn-primary" href={wa} target="_blank" rel="noopener"><Icon name="wa" size={16} />WhatsApp</a>}
    </div>}
  </>;
}
