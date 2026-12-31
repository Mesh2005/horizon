'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/client/api';
import { fmtDate, money, phones, sizeLabel, statusClass, titleCase, today } from '@/lib/util';
import type { LandRow, Lists } from '@/lib/types';
import { Topbar } from '@/components/admin/Shell';
import { useLandForm } from '@/components/admin/LandForm';
import { exportCSV, FILTER_LABELS, filterLands, loadFilters, loadSort, QUICK, saveFilters, sortLands, type LandFilters, type SortState } from '@/components/admin/filters';
import Icon from '@/components/staff/Icon';
import { useFeedback } from '@/components/staff/Feedback';
import Board from '@/components/admin/Board';
import { changeLand, warmLand } from '@/components/admin/landStore';
import { ShareModal } from '@/components/admin/ShareList';
import { needsOf } from '@/lib/landcare';
import { useApi, useStaff } from '@/components/staff/Staff';
import { Negotiable, Empty, Skeleton, StatusPill, TelLinks, v } from '@/components/staff/bits';

const SORT_OPTIONS: [string, string][] = [['id:-1', 'Newest first'], ['id:1', 'Oldest first'], ['total_price:1', 'Lowest price first'], ['total_price:-1', 'Highest price first'],
  ['total_perches:-1', 'Largest first'], ['total_perches:1', 'Smallest first'], ['price_per_perch:1', 'Lowest price per perch']];

const Thumb = ({ l }: { l: LandRow }) => l.cover_id ? <img className="thumb" src={`/media/${l.cover_id}?w=160`} alt="" loading="lazy" /> : <div className="thumb"><Icon name="land" size={18} /></div>;

const NONE: LandRow[] = [];

export default function LandsPage() {
  const { data, error } = useApi<LandRow[]>('/api/lands');
  const lands = data || NONE;
  const { me, listValues, refresh } = useStaff();
  const { toast, confirm } = useFeedback();
  const landForm = useLandForm();
  const router = useRouter();

  const [f, setF] = useState<LandFilters>({});
  const [sort, setSort] = useState<SortState>({ key: 'id', dir: -1 });
  const [panel, setPanel] = useState(false);
  const [limit, setLimit] = useState(60);
  const [ready, setReady] = useState(false);
  const [board, setBoard] = useState(false);
  const [sharing, setSharing] = useState<LandRow[] | null>(null);
  const [picked, setPicked] = useState<Set<number>>(new Set());

  useEffect(() => { setF(loadFilters()); setSort(loadSort()); setBoard(localStorage.getItem('hz.board') === '1'); setReady(true); }, []);
  useEffect(() => { if (ready) saveFilters(f, sort); }, [f, sort, ready]);

  const fDeferred = useDeferredValue(f);
  const list = useMemo(() => sortLands(filterLands(lands, fDeferred), sort, listValues('status')), [lands, fDeferred, sort, listValues]);
  const shown = list.slice(0, limit);
  const firstRows = shown.slice(0, 12).map((l) => l.id).join();
  useEffect(() => { for (const id of firstRows ? firstRows.split(',') : []) router.prefetch(`/admin/lands/${id}`, { kind: 'full' }); }, [firstRows, router]);
  const nFilters = Object.keys(f).filter((k) => FILTER_LABELS[k]).length + (f.sp?.length ? 1 : 0);

  const setField = (k: keyof LandFilters, val: string) => setF((cur) => { const n = { ...cur }; if (val.trim()) (n as Record<string, unknown>)[k] = val; else delete n[k]; return n; });
  const toggleSp = (s: string) => setF((cur) => { const sp = cur.sp || []; return { ...cur, sp: sp.includes(s) ? sp.filter((x) => x !== s) : [...sp, s] }; });
  const sortBy = (k: string) => setSort((s) => ({ key: k, dir: s.key === k ? (-s.dir as 1 | -1) : k === 'id' ? -1 : 1 }));

  const view = (b: boolean) => { setBoard(b); setPicked(new Set()); localStorage.setItem('hz.board', b ? '1' : '0'); };
  const pick = (id: number, on: boolean) => setPicked((s) => { const n = new Set(s); if (on) n.add(id); else n.delete(id); return n; });
  const chosen = list.filter((l) => picked.has(l.id)); // only what is still in the filtered list
  const bulk = async (body: { status?: string; is_public?: boolean }, what: string) => {
    if (!(await confirm(`Change ${chosen.length} land${chosen.length === 1 ? '' : 's'}?`, what, 'Change'))) return;
    try { await api('/api/lands/bulk', { method: 'POST', body: { ids: chosen.map((l) => l.id), ...body } }); toast(`${chosen.length} land${chosen.length === 1 ? '' : 's'} changed`); setPicked(new Set()); } catch (e) { toast((e as Error).message, 'err'); }
    refresh();
  };

  const changeStatus = async (l: LandRow, status: string) => {
    const old = l.status;
    changeLand(l.id, { status });
    try { await api(`/api/lands/${l.id}`, { method: 'PUT', body: { status } }); toast(`${l.land_code} → ${status}`); }
    catch (err) { toast((err as Error).message, 'err'); changeLand(l.id, { status: old }); refresh(); return; }
    refresh();
    if (status === 'Sold' && (await confirm(`${l.land_code} is sold`, 'Save the final price and your commission now? It takes a minute, and the sales report uses it.', 'Save the sale'))) router.push(`/admin/lands/${l.id}?tab=sale`);
  };

  const setPublic = async (l: LandRow, on: boolean) => {
    const missing = [!l.photo_count && 'photos', !l.total_price && 'a price', !l.total_perches && 'a size'].filter(Boolean);
    if (on && missing.length && !(await confirm(`List ${l.land_code} on the website?`, `This land has no ${missing.join(', no ')}. Visitors will see it without that.`, 'List it anyway'))) return;
    const mark = (is_public: number) => changeLand(l.id, { is_public });
    mark(on ? 1 : 0);
    try { await api(`/api/lands/${l.id}`, { method: 'PUT', body: { is_public: on } }); toast(on ? `${l.land_code} is on the website` : `${l.land_code} is off the website`); }
    catch (err) { toast((err as Error).message, 'err'); mark(on ? 0 : 1); }
    refresh();
  };

  const opts = (name: keyof Lists) => listValues(name).map((x) => <option key={x}>{x}</option>);
  const Th = ({ k, children, cls }: { k: string; children: React.ReactNode; cls?: string }) =>
    <th className={`${cls || ''}${sort.key === k ? ' sorted' : ''}`} onClick={() => sortBy(k)}>{children} <span className="arr">↕</span></th>;

  return (
    <>
      <Topbar title="Lands" note="Every land you have. Click one to open it.">
        {!!lands.length && <Link className="btn btn-line" href="/admin/lands/complete"><Icon name="check" size={16} />Fill in missing details</Link>}
        <button className="btn btn-line" title="Download the lands in this list as an Excel file" onClick={() => { exportCSV(list, today(), me.super); toast(`Exported ${list.length} lands`); }}><Icon name="download" /><span className="hide-sm">Download</span></button>
        <button className="btn btn-primary" onClick={() => landForm.open()}><Icon name="plus" />Add land</button>
      </Topbar>
      <div className="content">
        {error ? <Empty card title="Could not load this page">{error}</Empty> : !data ? <Skeleton /> : <>
          <div className="toolbar">
            <label className="search field" style={{ gap: 0 }}><Icon name="search" size={17} />
              <input className="input" placeholder={me.super ? 'Search ID, owner, phone, area, notes…' : 'Search ID, area, notes…'} value={f.q || ''} autoComplete="off" onChange={(e) => { setField('q', e.target.value); setLimit(60); }} /></label>
            <select className="input" style={{ width: 'auto' }} aria-label="Status" value={f.status || ''} onChange={(e) => setField('status', e.target.value)}><option value="">Any status</option>{opts('status')}</select>
            <button className="btn btn-line" onClick={() => setPanel((p) => !p)}><Icon name="filter" size={16} />More filters {nFilters > 0 && <span className="pill plain ok">{nFilters}</span>}</button>
            <select className="input" style={{ width: 'auto' }} aria-label="Order" value={`${sort.key}:${sort.dir}`} onChange={(e) => { const [k, d] = e.target.value.split(':'); setSort({ key: k, dir: +d as 1 | -1 }); }}>
              {SORT_OPTIONS.map(([val, t]) => <option key={val} value={val}>{t}</option>)}
            </select>
          </div>
          <div className="quick"><span className="types-pick view-pick" role="group" aria-label="View"><button aria-pressed={!board} onClick={() => view(false)}><Icon name="sheet" size={15} />List</button><button aria-pressed={board} onClick={() => view(true)}><Icon name="board" size={15} />Board</button></span>{QUICK.map(([val, t]) => <button key={t} className={`chip${(f.quick || '') === val ? ' on' : ''}`} onClick={() => setField('quick', val)}>{t}</button>)}</div>
          {panel && (
            <div className="card filter-panel">
              <div className="field"><label>Property type</label><select value={f.type || ''} onChange={(e) => setField('type', e.target.value)}><option value="">Any</option>{opts('property_type')}</select></div>
              <div className="field"><label>Road facing</label><select value={f.road || ''} onChange={(e) => setField('road', e.target.value)}><option value="">Any</option>{opts('road')}</select></div>
              <div className="field"><label>Size (perches)</label><div className="range">
                <input inputMode="decimal" placeholder="Min" value={f.smin || ''} onChange={(e) => setField('smin', e.target.value)} />
                <input inputMode="decimal" placeholder="Max" value={f.smax || ''} onChange={(e) => setField('smax', e.target.value)} /></div></div>
              <div className="field"><label>Total price (million Rs.)</label><div className="range">
                <input inputMode="decimal" placeholder="Min" value={f.pmin || ''} onChange={(e) => setField('pmin', e.target.value)} />
                <input inputMode="decimal" placeholder="Max" value={f.pmax || ''} onChange={(e) => setField('pmax', e.target.value)} /></div></div>
              <div className="field"><label>Deed type</label><select value={f.deed || ''} onChange={(e) => setField('deed', e.target.value)}><option value="">Any</option>{opts('deed_type')}</select></div>
              <div className="field"><label>Town / area</label><input value={f.town || ''} onChange={(e) => setField('town', e.target.value)} placeholder="e.g. Millawa" /></div>
              <div className="field"><label>Max per perch (Rs.)</label><input inputMode="numeric" placeholder="e.g. 500000" value={f.ppmax || ''} onChange={(e) => setField('ppmax', e.target.value)} /></div>
              <div className="field"><label>Max km from Kurunegala</label><input inputMode="decimal" value={f.dist || ''} onChange={(e) => setField('dist', e.target.value)} /></div>
              <div className="field"><label>Lead source</label><input value={f.source || ''} onChange={(e) => setField('source', e.target.value)} placeholder="e.g. facebook" /></div>
              <div className="field"><label>Added from</label><input type="date" value={f.from || ''} onChange={(e) => setField('from', e.target.value)} /></div>
              <div className="field"><label>Added to</label><input type="date" value={f.to || ''} onChange={(e) => setField('to', e.target.value)} /></div>
              <div className="field sp-chips"><label>Must have (selling points)</label><div className="chips">
                {listValues('selling_point').map((s) => <button key={s} className={`chip${(f.sp || []).includes(s) ? ' on' : ''}`} onClick={() => toggleSp(s)}>{s}</button>)}</div></div>
              <div className="span-all" style={{ display: 'flex', justifyContent: 'flex-end' }}><button className="btn btn-ghost btn-sm" onClick={() => setF({})}>Clear all filters</button></div>
            </div>
          )}
          <div className="active-filters">
            {Object.entries(f).filter(([k]) => FILTER_LABELS[k]).map(([k, val]) => <button key={k} onClick={() => setField(k as keyof LandFilters, '')}>{FILTER_LABELS[k]}: {String(val)} ✕</button>)}
            {(f.sp || []).map((s) => <button key={s} onClick={() => toggleSp(s)}>Has: {s} ✕</button>)}
          </div>
          {board ? <Board columns={listValues('status')} items={list} columnOf={(l) => l.status} name={(l) => l.land_code} onMove={changeStatus} card={(l) => <Link href={`/admin/lands/${l.id}`} draggable={false} onPointerDown={() => warmLand(l.id)}>
            <b>{titleCase(l.town || l.location || 'Unknown area')}</b><small>{l.land_code}, {sizeLabel(l.total_perches).toLowerCase()}</small><span className="mono">{l.total_price == null ? 'No price' : money(l.total_price)}</span></Link>} />
          : <div className="card lands-box">
            {chosen.length > 0 && <div className="bulk" role="region" aria-label="Change the chosen lands"><b>{chosen.length} chosen</b>
              <select className="input mini" aria-label="Set status" value="" onChange={(e) => bulk({ status: e.target.value }, `Their status becomes ${e.target.value}.`)}><option value="" disabled>Set status…</option>{opts('status')}</select>
              <button className="btn btn-line btn-sm" onClick={() => { const bare = chosen.filter((l) => !l.photo_count || !l.total_price || !l.total_perches).length; bulk({ is_public: true }, bare ? `They appear on the website. ${bare} of them ${bare === 1 ? 'has' : 'have'} no photos, price or size yet.` : 'They appear on the website.'); }}>Put on website</button>
              <button className="btn btn-line btn-sm" onClick={() => bulk({ is_public: false }, 'They are taken off the website.')}>Take off website</button>
              <button className="btn btn-line btn-sm" onClick={() => setSharing(chosen)}>Private list for a buyer</button>
              <button className="btn btn-ghost btn-sm" onClick={() => setPicked(new Set())}>Cancel</button></div>}
            <div className="table-wrap lands"><table className="data">
              <thead><tr>
                <th className="pick"><input type="checkbox" aria-label="Choose all lands in the list" checked={chosen.length > 0 && chosen.length === list.length} onChange={(e) => setPicked(new Set(e.target.checked ? list.map((l) => l.id) : []))} /></th><th className="opt-photo" style={{ width: '1%' }} /><Th k="id">Land</Th><Th k="town">Area</Th><Th k="road_facing" cls="opt-road">Road</Th><Th k="total_perches">Size</Th>
                <Th k="total_price">Price</Th><th className="opt">Type / deed</th><Th k="status">Status</Th>{me.super && <Th k="owner">Owner</Th>}<Th k="visits" cls="opt-wide">Visits, photos, deeds</Th><th style={{ cursor: 'default' }}>Website</th>
              </tr></thead>
              <tbody className="stagger">
                {shown.length ? shown.map((l, i) => (
                  <tr key={l.id} style={v({ '--i': i })} onPointerEnter={() => { warmLand(l.id); router.prefetch(`/admin/lands/${l.id}`, { kind: 'full' }); }} onClick={(e) => { if (!(e.target as HTMLElement).closest('select, a, button, label, .pick')) router.push(`/admin/lands/${l.id}`); }}>
                    <td className="pick"><input type="checkbox" aria-label={`Choose ${l.land_code}`} checked={picked.has(l.id)} onChange={(e) => pick(l.id, e.target.checked)} /></td>
                    <td className="opt-photo"><Thumb l={l} /></td>
                    <td><div className="cell-main">{l.land_code}</div><div className="cell-sub nowrap">{fmtDate(l.date_added)}</div></td>
                    <td><div className="cell-main">{l.town ? titleCase(l.town) : <span className="none">No town yet</span>}</div><div className="cell-sub">{[l.location && l.location.toLowerCase() !== l.town?.toLowerCase() ? titleCase(l.location) : '', l.distance_km != null ? `${l.distance_km} km away` : ''].filter(Boolean).join(', ')}</div></td>
                    <td className="nowrap opt-road">{l.road_facing || <span className="none">No road yet</span>}</td>
                    <td className="nowrap mono">{l.total_perches ? sizeLabel(l.total_perches) : <span className="none">No size yet</span>}</td>
                    <td className="nowrap"><div className="cell-main mono">{l.total_price ? money(l.total_price) : <span className="none">No price yet</span>}</div>{!!l.price_per_perch && <div className="cell-sub mono">{money(l.price_per_perch, false)} a perch</div>}<Negotiable l={l} />
                      {l.price_check === 'Check price' && <span className="pill warn plain" title="Size × per perch price does not match total price">Price to check</span>}</td>
                    <td className="opt"><div>{l.property_type || <span className="none">No type yet</span>}</div><div className="cell-sub">{l.deed_type || ''}</div></td>
                    <td><select className={`status-select ${statusClass(l.status)}`} aria-label="Status" value={l.status} onChange={(e) => changeStatus(l, e.target.value)}>{opts('status')}</select></td>
                    {me.super && <td>{l.owner_name && <div className="cell-main">{titleCase(l.owner_name)}</div>}<div className="cell-sub nowrap" title={l.owner_phone || ''}><TelLinks phone={phones(l.owner_phone)[0]} />{phones(l.owner_phone).length > 1 && ` +${phones(l.owner_phone).length - 1}`}</div></td>}
                    <td className="opt-wide"><div className="counts"><span title="Visits"><Icon name="pin" size={13} />{l.visit_count}</span><span title="Photos"><Icon name="visit" size={13} />{l.photo_count}</span><span title="Deed photos"><Icon name="deed" size={13} />{l.deed_count}</span></div></td>
                    <td><div className="row-actions"><label className="switch web-switch" title={l.is_public ? 'Listed on the website' : 'Not on the website'}><input type="checkbox" aria-label={`Show ${l.land_code} on the website`} checked={!!l.is_public} onChange={(e) => setPublic(l, e.target.checked)} /><span className="track" /></label>
                      <button className="btn btn-line btn-sm" aria-label={`Edit ${l.land_code}`} onClick={() => landForm.open(l)}><Icon name="edit" size={14} /><span className="edit-word">Edit</span></button></div></td>
                  </tr>
                )) : <tr><td colSpan={12}><Empty title="No lands match">Try removing some filters.</Empty></td></tr>}
              </tbody>
            </table></div>
            <div className="land-cards" style={{ padding: 10 }}>
              {shown.length ? shown.map((l) => (
                <Link key={l.id} className="card land-card fade-in" onPointerDown={() => warmLand(l.id)} href={`/admin/lands/${l.id}`}><Thumb l={l} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}><b>{[l.land_code, titleCase(l.town || l.location || '')].filter(Boolean).join(', ')}</b><StatusPill s={l.status} /></div>
                    <div className="card-price">{l.total_price ? money(l.total_price) : <span className="none">No price yet</span>} <Negotiable l={l} /></div>
                    <div className="small muted">{[l.total_perches ? sizeLabel(l.total_perches) : 'No size yet', l.road_facing].filter(Boolean).join(', ')}</div>
                    {needsOf(l).length > 0 && <div className="small muted">{needsOf(l).length} detail{needsOf(l).length === 1 ? '' : 's'} missing</div>}
                    {me.super && <div className="small">{titleCase(l.owner_name || '')} {l.owner_phone || ''}</div>}</div>
                </Link>
              )) : <Empty title="No lands match" />}
            </div>
            <div className="pager"><span>Showing {shown.length} of {list.length} land{list.length === 1 ? '' : 's'}{list.length < lands.length ? `. You have ${lands.length} in total.` : ''}</span>
              {list.length > shown.length && <button className="btn btn-line btn-sm" onClick={() => setLimit((n) => n + 60)}>Show more</button>}</div>
          </div>}
        </>}
      </div>
      <ShareModal lands={sharing} onClose={() => { setSharing(null); setPicked(new Set()); }} />
    </>
  );
}
