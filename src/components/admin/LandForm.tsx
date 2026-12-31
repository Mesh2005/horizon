'use client';
// "Add land" / "Edit land" form, opened from anywhere in the office app via useLandForm().open(land?).
// openFor(owner) starts a new land for an owner who already has one: a contact number can be on any number of lands.
import { useRouter } from 'next/navigation';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { api, send } from '@/lib/client/api';
import { money, parseLKR, splitList, titleCase, today } from '@/lib/util';
import type { Land, Lists } from '@/lib/types';
import Modal, { ModalHead } from '@/components/staff/Modal';
import { useFeedback } from '@/components/staff/Feedback';
import RoadField from '@/components/staff/RoadField';
import { useStaff } from '@/components/staff/Staff';

type Owner = Pick<Land, 'owner_phone' | 'owner_name' | 'lead_source'>;
const Ctx = createContext<{ open: (land?: Land) => void; openFor: (owner: Owner) => void }>({ open: () => {}, openFor: () => {} });
export const useLandForm = () => useContext(Ctx);

export default function LandFormProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ open: boolean; land?: Land; owner?: Owner; key: number }>({ open: false, key: 0 });
  return (
    <Ctx.Provider value={{ open: (land) => setState((s) => ({ open: true, land, key: s.key + 1 })), openFor: (owner) => setState((s) => ({ open: true, owner, key: s.key + 1 })) }}>
      {children}
      <Modal open={state.open} onClose={() => setState((s) => ({ ...s, open: false }))} size="wide">
        <LandFormBody key={state.key} land={state.land} owner={state.owner} onClose={() => setState((s) => ({ ...s, open: false }))} />
      </Modal>
    </Ctx.Provider>
  );
}

type Vals = Record<string, string>;
const FIELDS = ['owner_phone', 'owner_name', 'lead_source', 'status', 'date_added', 'land_code', 'road_facing', 'town', 'city', 'location',
  'distance_km', 'maps_link', 'perches', 'acres', 'price_per_perch', 'price_per_acre', 'total_price', 'negotiable', 'property_type', 'deed_type', 'notes'];

function blank(): Vals {
  return Object.fromEntries(FIELDS.map((k) => [k, ''])) as Vals;
}

type Spot = { lat: number; lng: number; exact: boolean };
const NO_SPOT = 'In Google Maps, press and hold the exact spot until a red pin appears, then share that link.';

/** Says right away whether the land will be on the dashboard map. */
function LinkCheck({ value, pinned }: { value: string; pinned: boolean }) {
  const [res, setRes] = useState<{ for: string; link?: string | null; at?: Spot | null; error?: boolean } | null>(null);
  const text = value.trim();
  useEffect(() => {
    if (!text) return;
    const stop = new AbortController();
    const t = setTimeout(() => {
      send<{ link: string | null; at: Spot | null }>('/api/lands/locate/check', { method: 'POST', body: { link: text }, signal: stop.signal })
        .then((r) => setRes({ for: text, ...r })).catch(() => { if (!stop.signal.aborted) setRes({ for: text, error: true }); });
    }, 400);
    return () => { clearTimeout(t); stop.abort(); };
  }, [text]);
  if (!text) return <span className="hint">Paste it and the land goes on the dashboard map by itself</span>;
  if (res?.for !== text) return <span className="hint" role="status">Finding the location…</span>;
  if (res.error) return <span className="hint" role="status">Could not check the link now. It is tried again after saving.</span>;
  if (!res.link) return <span className="calc bad" role="status">This is not a Google Maps link, so it will not be saved.</span>;
  if (!res.at) return <span className="calc bad" role="status">No exact location in this link{pinned ? ', so the pin stays where it is' : ''}. {NO_SPOT}</span>;
  return <span className="calc" role="status">✓ {res.at.exact ? 'Location found' : 'Approximate location found'}. <a href={`https://www.google.com/maps?q=${res.at.lat},${res.at.lng}`} target="_blank" rel="noopener">Check it ↗</a></span>;
}

/** Shows while typing which lands this owner already has. One owner can have many lands, so it never stops anyone. */
function SameOwner({ phone, except }: { phone: string; except?: number }) {
  const [res, setRes] = useState<{ for: string; found: number; lands: { id: number; land_code: string; town: string | null; status: string }[] } | null>(null);
  const text = phone.trim(), enough = text.replace(/\D/g, '').length >= 9;
  useEffect(() => {
    if (!enough) return;
    const stop = new AbortController();
    const t = setTimeout(() => { send<{ found: number; lands: [] }>('/api/lands/duplicate', { method: 'POST', body: { phone: text, except }, signal: stop.signal }).then((r) => setRes({ for: text, ...r })).catch(() => {}); }, 400);
    return () => { clearTimeout(t); stop.abort(); };
  }, [text, enough, except]);
  if (!enough || res?.for !== text || !res.found) return <span className="hint">Several? Separate with /</span>;
  return <span className="calc" role="status">{except ? 'This owner also has' : 'This owner already has'} {res.found === 1 ? '1 land' : `${res.found} lands`}{res.lands.length > 0 && <>: {res.lands.map((l, i) => <span key={l.id}>{i > 0 && ', '}<a href={`/admin/lands/${l.id}`} target="_blank">{[l.land_code, titleCase(l.town || '')].filter(Boolean).join(' ')}</a></span>)}{res.found > res.lands.length && ' and more'}</>}.{!except && ' You can add another one.'}</span>;
}

function LandFormBody({ land, owner, onClose }: { land?: Land; owner?: Owner; onClose: () => void }) {
  const { me, listValues, setLists, refresh } = useStaff();
  const { toast } = useFeedback();
  const router = useRouter();
  const first = useRef<HTMLInputElement>(null), town = useRef<HTMLInputElement>(null);

  const initial = (): Vals => {
    const v = blank();
    if (land) for (const k of FIELDS) v[k] = land[k as keyof Land] == null ? '' : String(land[k as keyof Land]);
    else Object.assign(v, { status: 'New lead', date_added: today(), city: 'Kurunegala', owner_phone: owner?.owner_phone || '', owner_name: owner?.owner_name || '', lead_source: owner?.lead_source || '' });
    return v;
  };
  const hidden = !!land && !me.super; // a new land needs its owner, but afterwards only the super admin sees them
  const [v, setV] = useState<Vals>(initial);
  const [before] = useState<Vals>(initial);
  const [sp, setSp] = useState<Set<string>>(() => new Set(splitList(land?.selling_points)));
  const [extraSp, setExtraSp] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [added, setAdded] = useState(0);
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setV((s) => ({ ...s, [k]: e.target.value }));
  const allSp = [...new Set([...listValues('selling_point'), ...sp, ...extraSp])];

  // Live checks, same rule as the sheet's "Price check" column.
  const p = parseFloat(v.perches) || 0, a = parseFloat(v.acres) || 0, tp = p + a * 160;
  const pp = parseLKR(v.price_per_perch), pa = parseLKR(v.price_per_acre), tot = parseLKR(v.total_price);
  const expected = pp && tp ? pp * tp : pa && tp ? (pa * tp) / 160 : null;
  const mismatch = !!(tot && expected && Math.abs(expected - tot) / tot > 0.01);
  const useCalc = (e: React.MouseEvent) => { e.preventDefault(); setV((s) => ({ ...s, total_price: String(Math.round(expected!)) })); };

  const opts = (name: keyof Lists, empty: string | null) => <>
    {empty !== null && <option value="">{empty}</option>}
    {listValues(name).map((x) => <option key={x}>{x}</option>)}
  </>;

  const addSp = async () => {
    const name = prompt('New selling point (e.g. "Paddy field view")')?.trim();
    if (!name) return;
    try { setLists((await api<{ lists: Lists }>('/api/lists', { method: 'POST', body: { list_name: 'selling_point', value: name } })).lists); } catch { /* keep it local */ }
    setExtraSp((x) => [...x, name]);
    setSp((s) => new Set(s).add(name));
  };

  const save = async (another: false | 'any' | 'owner') => {
    setBusy(true); setError('');
    const body: Record<string, unknown> = { ...v, negotiable: v.negotiable === '1', selling_points: [...sp] };
    if (hidden) { delete body.owner_phone; delete body.owner_name; }
    try {
      if (land) {
        // Only what was changed here: a colleague may have changed something else while this form was open
        for (const k of FIELDS) if (v[k] === before[k]) delete body[k];
        if ([...sp].join() === splitList(land.selling_points).join()) delete body.selling_points;
        await api(`/api/lands/${land.id}`, { method: 'PUT', body });
        toast('Saved'); refresh(); onClose();
      } else {
        const r = await api<{ id: number; land_code: string }>('/api/lands', { method: 'POST', body });
        toast(`Added ${r.land_code}`); refresh();
        if (another) { setAdded((n) => n + 1); setV({ ...blank(), status: 'New lead', date_added: today(), city: 'Kurunegala', lead_source: v.lead_source, ...(another === 'owner' && { owner_phone: v.owner_phone, owner_name: v.owner_name }) }); setSp(new Set()); (another === 'owner' ? town : first).current?.focus(); }
        else { onClose(); router.push(`/admin/lands/${r.id}`); }
      }
    } catch (err) { setError((err as Error).message); }
    setBusy(false);
  };

  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); save(false); }}>
      <ModalHead title={land ? `Edit ${land.land_code}` : 'Add a new land'} onClose={onClose} />
      <div className="modal-body">
        <fieldset><legend><span className="n">1</span>{hidden ? 'Lead' : <>Owner &amp; lead</>}</legend><div className="grid-3">
          {!hidden && <><div className="field"><label>Owner phone</label><input ref={first} autoFocus={!owner} value={v.owner_phone} onChange={set('owner_phone')} inputMode="tel" placeholder="07X XXX XXXX" /><SameOwner key={added} phone={v.owner_phone} except={land?.id} /></div>
          <div className="field"><label>Owner name</label><input value={v.owner_name} onChange={set('owner_name')} />{!me.super && <span className="hint">Only the super admin sees the owner after saving</span>}</div></>}
          <div className="field"><label>Lead source</label><input value={v.lead_source} onChange={set('lead_source')} placeholder="e.g. December land ad" /></div>
          <div className="field"><label>Status</label><select value={v.status} onChange={set('status')}>{opts('status', null)}</select></div>
          <div className="field"><label>Date added</label><input type="date" value={v.date_added} onChange={set('date_added')} /></div>
          <div className="field"><label>Land ID</label><input value={v.land_code} onChange={set('land_code')} placeholder="Auto (e.g. L013)" /></div>
        </div></fieldset>
        <fieldset><legend><span className="n">2</span>Location</legend><div className="grid-3">
          <RoadField key={added} label="Road facing" value={v.road_facing} onChange={(road_facing) => setV((s) => ({ ...s, road_facing }))} />
          <div className="field"><label>Town / area</label><input ref={town} autoFocus={!!owner} value={v.town} onChange={set('town')} placeholder="e.g. Millawa" /></div>
          <div className="field"><label>City</label><input value={v.city} onChange={set('city')} /></div>
          <div className="field"><label>Exact location / landmark</label><input value={v.location} onChange={set('location')} placeholder="Village, junction, near temple…" /></div>
          <div className="field"><label>Km from Kurunegala</label><input value={v.distance_km} onChange={set('distance_km')} inputMode="decimal" /></div>
          <div className="field"><label>Google Maps link</label><input value={v.maps_link} onChange={set('maps_link')} inputMode="url" placeholder="https://maps.app.goo.gl/…" /><LinkCheck value={v.maps_link} pinned={land?.pin_from === 'map'} /></div>
        </div></fieldset>
        <fieldset><legend><span className="n">3</span>Size &amp; price</legend><div className="grid-3">
          <div className="field"><label>Perches</label><input value={v.perches} onChange={set('perches')} inputMode="decimal" /></div>
          <div className="field"><label>Acres (big lands)</label><input value={v.acres} onChange={set('acres')} inputMode="decimal" /><span className="calc">{a ? `Total: ${+tp.toFixed(2)} perches` : ''}</span></div>
          <div className="field"><label>Per perch price (Rs.)</label><input value={v.price_per_perch} onChange={set('price_per_perch')} inputMode="decimal" placeholder="e.g. 450000" /><span className="calc">{pp ? money(pp, false) : ''}</span></div>
          <div className="field"><label>Per acre price (Rs.)</label><input value={v.price_per_acre} onChange={set('price_per_acre')} inputMode="decimal" /><span className="calc">{pa ? money(pa, false) : ''}</span></div>
          <div className="field span-2"><label htmlFor="total-price">Total price (Rs.)</label><div className="price-row"><input id="total-price" value={v.total_price} onChange={set('total_price')} inputMode="decimal" placeholder="e.g. 12750000 or 12.75 Mn" />
            <label className="tick"><input type="checkbox" checked={v.negotiable === '1'} onChange={(e) => setV((s) => ({ ...s, negotiable: e.target.checked ? '1' : '' }))} />Negotiable</label></div>
            <span className={`calc${mismatch ? ' bad' : ''}`}>
              {mismatch ? <>{money(tot, false)} doesn&apos;t match size × price ({money(Math.round(expected!), false)}). <a href="#" onClick={useCalc}>Use {money(Math.round(expected!))}</a></>
                : tot ? `${money(tot, false)}${expected ? ' ✓ matches' : ''}`
                : expected ? <>Size × price = {money(Math.round(expected), false)} <a href="#" onClick={useCalc}>Use it</a></> : ''}
            </span></div>
        </div></fieldset>
        <fieldset><legend><span className="n">4</span>Property</legend><div className="grid-2">
          <div className="field"><label>Property type</label><select value={v.property_type} onChange={set('property_type')}>{opts('property_type', 'Choose…')}</select></div>
          <div className="field"><label>Deed type</label><select value={v.deed_type} onChange={set('deed_type')}>{opts('deed_type', 'Choose…')}</select></div>
          <div className="field span-all"><label>Selling points</label><div className="sp-picker">
            {allSp.map((s) => <button key={s} type="button" className={`chip${sp.has(s) ? ' on' : ''}`}
              onClick={() => setSp((cur) => { const n = new Set(cur); if (n.has(s)) n.delete(s); else n.add(s); return n; })}>{s}</button>)}
            <button type="button" className="chip add" onClick={addSp}>+ New</button></div></div>
          <div className="field span-all"><label>Notes</label><textarea rows={3} value={v.notes} onChange={set('notes')} /></div>
        </div></fieldset>
        <div className="err-msg">{error}</div>
      </div>
      <div className="modal-foot">
        <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
        {!land && <button type="button" className="btn btn-line" disabled={busy} onClick={() => save('any')}>Save &amp; add another</button>}
        {!land && (v.owner_phone.trim() || v.owner_name.trim()) && <button type="button" className="btn btn-line" disabled={busy} onClick={() => save('owner')}>Save &amp; add another of this owner</button>}
        <button type="submit" className="btn btn-primary" disabled={busy}>{land ? 'Save changes' : 'Save land'}</button>
      </div>
    </form>
  );
}
