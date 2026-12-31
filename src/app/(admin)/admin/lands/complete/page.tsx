'use client';
// One land at a time, with only the boxes that are still empty.
import Link from 'next/link';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { api } from '@/lib/client/api';
import { describeLand, NEED_NAMES, needsOf, type Need } from '@/lib/landcare';
import { CLOSED_STATUSES, money, parseLKR, parseNum, phones, sizeLabel, sourceName, titleCase, totalPerches } from '@/lib/util';
import type { Land, LandRow, Lists } from '@/lib/types';
import { Topbar } from '@/components/admin/Shell';
import Icon from '@/components/staff/Icon';
import { useFeedback } from '@/components/staff/Feedback';
import RoadField from '@/components/staff/RoadField';
import { useApi, useStaff } from '@/components/staff/Staff';
import { uploadPhotos } from '@/components/staff/photos';
import { Empty, Skeleton, StatusPill } from '@/components/staff/bits';

export default function CompletePage() {
  const { data: lands, error } = useApi<LandRow[]>('/api/lands');
  const [queue, setQueue] = useState<number[] | null>(null); // fixed when the page opens, so a land does not jump away while someone works on it
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (!lands || queue) return;
    const first = Number(new URLSearchParams(location.search).get('land'));
    const ids = lands.filter((l) => !CLOSED_STATUSES.includes(l.status) && needsOf(l).length).sort((a, b) => needsOf(a).length - needsOf(b).length || a.id - b.id).map((l) => l.id);
    setQueue(first && ids.includes(first) ? [first, ...ids.filter((x) => x !== first)] : ids);
  }, [lands, queue]);
  const open = (lands || []).filter((l) => !CLOSED_STATUSES.includes(l.status)), done = open.filter((l) => !needsOf(l).length).length;
  const land = queue && lands?.find((l) => l.id === queue[at]);
  return (
    <>
      <Topbar title="Complete your lands" note="Fill in what is missing, one land at a time."><Link className="btn btn-ghost" href="/admin/lands"><Icon name="back" />All lands</Link></Topbar>
      <div className="content narrow">
        {error ? <Empty card title="Could not load this page">{error}</Empty> : !lands || !queue ? <Skeleton /> : <>
          <div className="complete-bar"><p><b>{done} of {open.length}</b> lands are complete</p><div className="meter"><i style={{ width: `${open.length ? (done / open.length) * 100 : 0}%` }} /></div></div>
          {land ? <One key={land.id} land={land} left={queue.length - at - 1} onNext={() => { setAt((n) => n + 1); scrollTo({ top: 0 }); }} onBack={at ? () => setAt((n) => n - 1) : undefined} />
            : <Empty card title={queue.length ? 'You reached the end of the list' : 'Every land is complete'}>{queue.length > 0 && done < open.length ? <button className="btn btn-primary" style={{ marginTop: 12 }} onClick={() => { setQueue(null); setAt(0); }}>Start again with the {open.length - done} that still miss something</button> : <Link href="/admin/lands">Back to all lands</Link>}</Empty>}
        </>}
      </div>
    </>
  );
}

function One({ land: l, left, onNext, onBack }: { land: LandRow; left: number; onNext: () => void; onBack?: () => void }) {
  const { me, listValues, refresh } = useStaff();
  const { toast } = useFeedback();
  const [need] = useState<Need[]>(() => needsOf(l));
  const [v, setV] = useState<Record<string, string>>({});
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k: string) => (e: { target: { value: string } }) => setV((s) => ({ ...s, [k]: e.target.value }));
  const size = l.total_perches ?? totalPerches(parseNum(v.perches), parseNum(v.acres)), each = parseLKR(v.price_per_perch) ?? l.price_per_perch;
  const total = parseLKR(v.total_price), worked = !total && each && size ? Math.round(each * size) : null;
  // The text uses what is typed on this page too
  const text = useMemo(() => describeLand({ ...l, town: v.town || l.town, road_facing: v.road_facing || l.road_facing, property_type: v.property_type || l.property_type, deed_type: v.deed_type || l.deed_type, total_perches: size } as Land), [l, v, size]);
  const filled = Object.values(v).some((x) => x.trim()) || files.length > 0 || !!worked;

  const save = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setError('');
    const body: Record<string, unknown> = Object.fromEntries(Object.entries(v).filter(([, x]) => x.trim()));
    if (worked) body.total_price = worked;
    try {
      if (Object.keys(body).length) await api(`/api/lands/${l.id}`, { method: 'PUT', body });
      if (files.length) await uploadPhotos(l.id, 'property', files);
      toast(`${l.land_code} saved`); refresh(); onNext();
    } catch (err) { setError((err as Error).message); setBusy(false); }
  };
  const has = (k: Need) => need.includes(k);
  const pick = (k: 'property_type' | 'deed_type', label: string, list: keyof Lists) => has(k) && (
    <div className="field"><label htmlFor={`c-${k}`}>{label}</label><select id={`c-${k}`} value={v[k] || ''} onChange={set(k)}><option value="">Choose…</option>{listValues(list).map((x) => <option key={x}>{x}</option>)}</select></div>);
  const known = ([['Town', titleCase(l.town)], ['Place', titleCase(l.location)], ['Road', l.road_facing], ['Size', l.total_perches && sizeLabel(l.total_perches)], ['Price', l.total_price && money(l.total_price)], ['Type', l.property_type], ['Deed', l.deed_type],
    ['Good points', l.selling_points], ['Source', sourceName(l.lead_source)]] as [string, string | null | 0][]).filter(([, x]) => x);
  return (
    <form className="card" onSubmit={save}>
      <div className="card-pad complete-head">
        <div className="card-top"><h2>{l.land_code}{l.town ? `, ${titleCase(l.town)}` : ''}</h2><StatusPill s={l.status} /></div>
        {known.length > 0 && <dl className="known">{known.map(([k, x]) => <div key={k}><dt>{k}</dt><dd>{x}</dd></div>)}</dl>}
        {l.notes && <p className="known-notes"><b>Notes</b> {l.notes}</p>}
        <div className="chips">{me.super && l.owner_phone && <a className="btn btn-line btn-sm" href={`tel:${phones(l.owner_phone)[0]?.replace(/\s/g, '')}`}><Icon name="phone" size={14} />Call {titleCase(l.owner_name) || 'the owner'}</a>}<Link className="btn btn-line btn-sm" href={`/admin/lands/${l.id}`}>Open this land</Link></div>
      </div>
      <div className="card-pad complete-fields">
        <h3>Still missing: {need.map((n) => NEED_NAMES[n].toLowerCase()).join(', ')}</h3>
        <div className="grid-2">
          {has('town') && <div className="field"><label htmlFor="c-town">Town or area</label><input id="c-town" value={v.town || ''} onChange={set('town')} placeholder="e.g. Millawa" /></div>}
          {has('road_facing') && <RoadField id="c-road_facing" label="Road it faces" value={v.road_facing || ''} onChange={(road_facing) => setV((s) => ({ ...s, road_facing }))} />}
          {has('size') && <><div className="field"><label htmlFor="c-perches">Size in perches</label><input id="c-perches" inputMode="decimal" value={v.perches || ''} onChange={set('perches')} placeholder="e.g. 20" /></div>
            <div className="field"><label htmlFor="c-acres">Acres (big lands)</label><input id="c-acres" inputMode="decimal" value={v.acres || ''} onChange={set('acres')} /></div></>}
          {has('price') && <>{!l.price_per_perch && <div className="field"><label htmlFor="c-each">Price per perch (Rs.)</label><input id="c-each" inputMode="decimal" value={v.price_per_perch || ''} onChange={set('price_per_perch')} placeholder="e.g. 450000" /></div>}
            <div className="field"><label htmlFor="c-total">Total price (Rs.)</label><input id="c-total" inputMode="decimal" value={v.total_price || ''} onChange={set('total_price')} placeholder="e.g. 9 Mn" /><span className="calc">{total ? money(total, false) : worked ? `Size × price per perch: ${money(worked, false)} will be saved` : ''}</span></div></>}
          {pick('property_type', 'Property type', 'property_type')}{pick('deed_type', 'Deed type', 'deed_type')}
          {has('photos') && <div className="field span-all"><label htmlFor="c-photos">Photos</label><input id="c-photos" className="input" type="file" accept="image/*" multiple onChange={(e) => setFiles([...(e.target.files || [])])} />{files.length > 0 && <span className="calc">{files.length} chosen</span>}</div>}
          {has('public_description') && <div className="field span-all"><label htmlFor="c-text">Website description</label><textarea id="c-text" rows={4} value={v.public_description || ''} onChange={set('public_description')} placeholder="What buyers read on the website" />
            <button type="button" className="btn btn-line btn-sm" style={{ justifySelf: 'start' }} onClick={() => setV((s) => ({ ...s, public_description: text }))}>Write it for me</button>{v.public_description && <span className="hint">Read it and correct it before you save.</span>}</div>}
        </div>
        <div className="err-msg" role="alert">{error}</div>
      </div>
      <div className="complete-foot">{onBack && <button type="button" className="btn btn-ghost" onClick={onBack}>Back</button>}<span className="muted">{left ? `${left} more after this` : 'This is the last one'}</span>
        <button type="button" className="btn btn-line" onClick={onNext}>Skip</button><button className="btn btn-primary" disabled={busy || !filled}>{busy ? 'Saving…' : 'Save and next'}</button></div>
    </form>
  );
}
