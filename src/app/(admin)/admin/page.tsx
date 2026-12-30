'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '@/lib/client/api';
import { CLOSED_STATUSES, fmtDate, money, phones, sizeLabel, titleCase } from '@/lib/util';
import type { Dashboard, LandRow, Lists } from '@/lib/types';
import { Topbar } from '@/components/admin/Shell';
import { useLandForm } from '@/components/admin/LandForm';
import { filterLands, saveFilters, type LandFilters } from '@/components/admin/filters';
import { isSlow, needsOf, SLOW_DAYS } from '@/lib/landcare';
import Today from '@/components/admin/Today';
import LandMap, { kindOf } from '@/components/admin/LandMap';
import Icon from '@/components/staff/Icon';
import { useFeedback } from '@/components/staff/Feedback';
import { useApi, useStaff } from '@/components/staff/Staff';
import { Empty, Skeleton, StatusPill } from '@/components/staff/bits';

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
const TYPE_NAMES: Record<string, string> = { 'Land only': 'Land', 'With house': 'House', 'With building': 'Building' };
const onMap = (l: LandRow) => l.lat != null && l.lng != null;

function Figure({ label, value, href }: { label: string; value: string | number; href?: string }) {
  const body = <><small>{label}</small><b>{value}</b></>;
  return href ? <Link className="figure" href={href}>{body}</Link> : <div className="figure">{body}</div>;
}

export default function DashboardPage() {
  const { data: d, error } = useApi<Dashboard>('/api/dashboard');
  const { data: lands, error: landsError } = useApi<LandRow[]>('/api/lands');
  const { me, listValues, refresh } = useStaff();
  const { toast } = useFeedback();
  const landForm = useLandForm();
  const router = useRouter();
  const list = useRef<HTMLUListElement>(null);

  const [f, setF] = useState<LandFilters>({});
  const [selected, setSelected] = useState<number | null>(null);
  const [placing, setPlacing] = useState<LandRow | null>(null);
  const [draft, setDraft] = useState<{ lat: number; lng: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (k: keyof LandFilters, val: string) => setF((cur) => { const n = { ...cur }; if (val.trim()) (n as Record<string, unknown>)[k] = val; else delete n[k]; return n; });

  // Sold and dropped lands are hidden unless staff ask for that status
  const wanted = useDeferredValue(f);
  const active = useMemo(() => (lands || []).filter((l) => !CLOSED_STATUSES.includes(l.status)), [lands]);
  const shown = useMemo(() => filterLands(wanted.status ? lands || [] : active, wanted), [lands, active, wanted]);
  const located = shown.filter(onMap).length;

  const startPlacing = useCallback((l: LandRow) => {
    setPlacing(l); setSelected(l.id); setDraft(onMap(l) ? { lat: l.lat!, lng: l.lng! } : null);
    requestAnimationFrame(() => document.querySelector('.explorer-map')?.scrollIntoView({ block: 'center' }));
  }, []);
  const stopPlacing = () => { setPlacing(null); setDraft(null); };

  // Google links that came in without a position (sheet import) are read once per visit
  const unread = !!lands?.some((l) => l.maps_link && !onMap(l));
  const tried = useRef(false);
  useEffect(() => {
    if (!unread || tried.current) return;
    tried.current = true;
    api<{ found: number }>('/api/lands/locate', { method: 'POST' }).then((r) => { if (r.found) refresh(); }).catch(() => {});
  }, [unread, refresh]);
  // "/admin?place=12" comes from a land's own page
  useEffect(() => {
    const id = Number(new URLSearchParams(location.search).get('place')), l = id ? lands?.find((x) => x.id === id) : undefined;
    if (l) { router.replace('/admin', { scroll: false }); startPlacing(l); }
  }, [lands, router, startPlacing]);
  useEffect(() => { // scrolls only the list, never the page
    const ul = list.current, el = ul?.querySelector<HTMLElement>('.on'); if (!ul || !el) return;
    const a = el.getBoundingClientRect(), b = ul.getBoundingClientRect();
    if (a.top < b.top || a.bottom > b.bottom) ul.scrollTop += a.top - b.top - 8;
  }, [selected]);

  const savePlace = async () => {
    if (!placing || !draft) return;
    setSaving(true);
    try { await api(`/api/lands/${placing.id}/pin`, { method: 'PUT', body: draft }); toast(`${placing.land_code} is on the map`); stopPlacing(); refresh(); }
    catch (e) { toast((e as Error).message, 'err'); }
    setSaving(false);
  };
  const openLands = (filters: LandFilters) => { saveFilters(filters); router.push('/admin/lands'); };

  const head = (
    <Topbar title="Dashboard">
      <Link className="btn btn-line hide-sm" href="/admin/lands"><Icon name="land" size={16} />All lands</Link>
      <button className="btn btn-primary" onClick={() => landForm.open()}><Icon name="plus" />Add land</button>
    </Topbar>
  );
  if (error || landsError) return <>{head}<div className="content"><Empty card title="Could not load this page">{error || landsError}</Empty></div></>;
  if (!d || !lands) return <>{head}<div className="content"><Skeleton /></div></>;

  const st = Object.fromEntries(d.byStatus.map((x) => [x.status, x.n]));
  const most = Math.max(1, ...d.byStatus.map((x) => x.n));
  const opts = (name: keyof Lists) => listValues(name).map((x) => <option key={x}>{x}</option>);
  const range = (label: string, lo: 'pmin' | 'smin', hi: 'pmax' | 'smax', from: string, to: string) => (
    <div className="field"><span className="label">{label}</span><div className="range">
      <input inputMode="decimal" placeholder={from} aria-label={`${label}, from`} value={f[lo] || ''} onChange={(e) => set(lo, e.target.value)} /><span>to</span>
      <input inputMode="decimal" placeholder={to} aria-label={`${label}, to`} value={f[hi] || ''} onChange={(e) => set(hi, e.target.value)} /></div></div>);
  const count = (test: (l: LandRow) => boolean) => active.filter(test).length, open = count((l) => needsOf(l).length > 0);
  const todo: [number, string, () => void][] = ([
    [count((l) => !l.total_price), 'lands have no price', () => openLands({ quick: 'missing' })],
    [count((l) => l.price_check === 'Check price'), 'have a price that does not fit the size', () => openLands({ quick: 'price' })],
    [count((l) => !l.photo_count), 'have no photos', () => openLands({ quick: 'nophotos' })],
    [count((l) => !l.visit_count), 'were never visited', () => openLands({ quick: 'novisit' })],
    [count(isSlow), `had nothing done for ${SLOW_DAYS} days`, () => openLands({ quick: 'slow' })],
    [count((l) => !onMap(l)), 'are not on the map', () => { setF({}); startPlacing(active.find((l) => !onMap(l))!); }],
    [count((l) => !l.is_public), 'are not on the website', () => openLands({ quick: 'private' })],
  ] as [number, string, () => void][]).filter(([n]) => n);

  return (
    <>{head}
      <div className="content home">
        <Today />
        <section className="card card-pad"><div className="card-top"><h3>Needs attention</h3>{open > 0 && <Link className="btn btn-primary btn-sm" href="/admin/lands/complete">Fill in missing details</Link>}</div>
          {todo.length ? <ul className="todo">{todo.map(([n, text, go]) => <li key={text}><button onClick={go}><b>{n}</b><span>{text}</span><Icon name="back" size={15} /></button></li>)}</ul>
            : <p className="muted" style={{ margin: 0 }}>Every land is complete.</p>}
        </section>
        <div className="card figures">
          <Figure label="Lands for sale" value={active.length} href="/admin/lands" />
          <Figure label="Asking prices together" value={money(d.totals.pipeline_value)} />
          <Figure label="On the website" value={d.totals.published} />
          <Figure label="Buyers still looking" value={d.totals.buyers} href="/admin/buyers" />
          <Figure label="Visits, last 7 days" value={d.totals.visits_week} href="/admin/visits" />
        </div>

        <section className="card explorer" aria-label="Find lands">
          <div className="explorer-filters">
            <div className="field"><span className="label">Property type</span>
              <div className="types-pick" role="group" aria-label="Property type">
                <button type="button" aria-pressed={!f.type} onClick={() => set('type', '')}>All</button>
                {listValues('property_type').map((x) => <button key={x} type="button" aria-pressed={f.type === x} onClick={() => set('type', x)}><i className={`is-${kindOf({ property_type: x })}`} />{TYPE_NAMES[x] || x}</button>)}
              </div></div>
            <div className="field"><label htmlFor="h-road">Road facing</label><select id="h-road" value={f.road || ''} onChange={(e) => set('road', e.target.value)}><option value="">All roads</option>{opts('road')}</select></div>
            {range('Size (perches)', 'smin', 'smax', '20', '30')}
            {range('Total price (million Rs.)', 'pmin', 'pmax', '5', '20')}
          </div>
          <div className="explorer-bar">
            <span className="count" aria-live="polite"><b>{plural(shown.length, 'land')}</b>, {located} on the map</span>
            {Object.keys(f).length > 0 && <button className="btn btn-ghost btn-sm" onClick={() => setF({})}>Clear filters</button>}
            <input className="input" type="search" aria-label="Search lands" placeholder={me.super ? 'Search ID, area, owner, phone' : 'Search ID, area, notes'} value={f.q || ''} autoComplete="off" onChange={(e) => set('q', e.target.value)} />
            <select className="input" aria-label="Status" value={f.status || ''} onChange={(e) => set('status', e.target.value)}><option value="">All for sale</option>{opts('status')}</select>
            <button className="btn btn-line btn-sm" onClick={() => openLands(f)}>Open in Lands</button>
          </div>
          <div className="explorer-body">
            <ul className="explorer-list" ref={list}>
              {shown.map((l) => (
                <li key={l.id} className={l.id === selected ? 'on' : ''}>
                  <button className="land-line" aria-expanded={l.id === selected} onClick={() => { if (!placing) setSelected(l.id === selected ? null : l.id); }}>
                    <i className={`dot is-${kindOf(l)}${onMap(l) ? '' : ' none'}`} />
                    <span><b>{titleCase(l.town || l.location || 'Unknown area')}</b><small>{[l.land_code, l.road_facing, sizeLabel(l.total_perches).replace('No size', 'no size yet')].filter(Boolean).join(', ')}</small></span>
                    <span className="price">{l.total_price == null ? 'No price yet' : money(l.total_price)}{!onMap(l) && <small>Not on map</small>}</span>
                  </button>
                  {l.id === selected && !placing && (
                    <div className="land-more">
                      <p><StatusPill s={l.status} /> {me.super && <span>{titleCase(l.owner_name) || 'Owner not set'}{l.owner_phone && <>, <a href={`tel:${phones(l.owner_phone)[0]?.replace(/\s/g, '')}`}>{phones(l.owner_phone)[0]}</a></>}</span>}</p>
                      <div>
                        <Link className="btn btn-primary btn-sm" href={`/admin/lands/${l.id}`}>Open</Link>
                        <button className="btn btn-line btn-sm" onClick={() => landForm.open(l)}>Edit</button>
                        <button className="btn btn-line btn-sm" onClick={() => startPlacing(l)}>{onMap(l) ? 'Move pin' : 'Set on map'}</button>
                        {onMap(l) && <a className="btn btn-line btn-sm" href={`https://www.google.com/maps?q=${l.lat},${l.lng}`} target="_blank" rel="noopener">Google Maps ↗</a>}
                      </div>
                    </div>)}
                </li>))}
              {!shown.length && <li><Empty title={lands.length ? 'No lands match' : 'No lands yet'}>{lands.length ? 'Remove a filter to see more.' : 'Add your first land to start.'}</Empty></li>}
            </ul>
            <div className="explorer-map">
              <LandMap lands={shown} selected={selected} onSelect={setSelected} placing={!!placing} draft={draft} onPlace={setDraft} />
              {!located && !placing && <p className="map-note">None of these lands is on the map yet. Click a land in the list, then “Set on map”.</p>}
              {placing && (
                <div className="place-bar" role="status">
                  <span><b>{placing.land_code}, {titleCase(placing.town || placing.location || '')}</b>{draft ? 'Click again to move it, or save.' : 'Zoom in and click the exact spot.'}</span>
                  <button className="btn btn-ghost btn-sm" onClick={stopPlacing}>Cancel</button>
                  <button className="btn btn-primary btn-sm" disabled={!draft || saving} onClick={savePlace}>Save location</button>
                </div>)}
            </div>
          </div>
        </section>

        <div className="home-grid">
          <section className="card card-pad"><h3>Lands by status</h3>
            <div className="bars">{listValues('status').map((s) => (
              <button key={s} className="bar-row" onClick={() => openLands({ status: s })}><span><StatusPill s={s} /></span>
                <span className="bar-track"><span className="bar-fill" style={{ display: 'block', width: `${((st[s] || 0) / most) * 100}%` }} /></span><b className="mono">{st[s] || 0}</b></button>))}</div>
          </section>
          <section className="card card-pad"><h3>Latest site visits</h3>
            {d.visits.length ? d.visits.slice(0, 5).map((x) => (
              <Link key={x.id} className="list-row" href={`/admin/lands/${x.land_id}`}><span className="code">{x.land_code}</span>
                <div style={{ flex: 1, minWidth: 0 }}><b>{titleCase(x.town || 'Unknown area')}</b><div className="small muted">{x.user_name || 'Someone'}, {fmtDate(x.visit_date)}</div></div></Link>
            )) : <p className="muted" style={{ margin: 0 }}>No visits yet. They appear here when the team saves one in the field app.</p>}
          </section>
        </div>
      </div>
    </>
  );
}
