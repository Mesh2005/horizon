'use client';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { api, withTransition } from '@/lib/client/api';
import { ago, CLOSED_STATUSES, fmtDate, money, phoneKey, phones, sizeLabel, sourceName, splitList, statusClass, titleCase, waLink } from '@/lib/util';
import { LEGAL_CHECKS, readChecks, type CheckState } from '@/lib/legal';
import type { Buyer, LandDetail, LandRow, MatchResult } from '@/lib/types';
import { Topbar } from '@/components/admin/Shell';
import { describeLand, isSlow, NEED_NAMES, needsOf, quietDays } from '@/lib/landcare';
import { FollowUp, landLabel, TaskModal } from '@/components/admin/Tasks';
import SalePanel from '@/components/admin/SalePanel';
import DocsPanel from '@/components/admin/DocsPanel';
import PosterButton from '@/components/admin/Poster';
import { useLandForm } from '@/components/admin/LandForm';
import { BuyerMatchRow, PhotoSection, VisitModal } from '@/components/admin/LandParts';
import Icon from '@/components/staff/Icon';
import { useFeedback } from '@/components/staff/Feedback';
import { changeLand, landFromList, removeLand } from '@/components/admin/landStore';
import { useApi, useStaff } from '@/components/staff/Staff';
import { Negotiable, Empty, Skeleton, StatusPill, TelLinks } from '@/components/staff/bits';

type Tab = 'overview' | 'photos' | 'deeds' | 'docs' | 'visits' | 'buyers' | 'sale' | 'website' | 'history';
const TABS: Tab[] = ['overview', 'photos', 'deeds', 'docs', 'visits', 'buyers', 'sale', 'website', 'history'];
type BuyerMatch = MatchResult & { buyer: Buyer };
const num = (n: number | null) => (n == null ? '' : n.toLocaleString('en-LK'));
/** An empty fact is left out: "Still missing" on top says what has to be filled in. */
const Fact = ({ k, children }: { k: string; children?: React.ReactNode }) => (children ? <div><small>{k}</small><b>{children}</b></div> : null);
const Group = ({ title, children }: { title: string; children: React.ReactNode }) => <section className="fact-group"><h3>{title}</h3><div className="facts">{children}</div></section>;

export default function LandPage() {
  const { id } = useParams<{ id: string }>();
  const { data: full, error } = useApi<LandDetail>(`/api/lands/${id}`);
  const { data: rows } = useApi<LandRow[]>('/api/lands');
  const { data: buyers } = useApi<BuyerMatch[]>(`/api/lands/${id}/buyers`);
  const { me, listValues, refresh } = useStaff();
  const { toast, confirm, viewPhotos } = useFeedback();
  const landForm = useLandForm();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('overview');
  const [visitOpen, setVisitOpen] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  const isAdmin = me.role === 'admin';
  const tabRow = useRef<HTMLDivElement>(null), ready = !!full;
  useEffect(() => { // on a phone the open tab can be outside the screen
    const row = tabRow.current, on = row?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (row && on) row.scrollLeft = on.offsetLeft - (row.clientWidth - on.offsetWidth) / 2;
  }, [tab, ready]);
  useEffect(() => { const t = new URLSearchParams(location.search).get('tab') as Tab; if (TABS.includes(t)) setTab(t); }, []); // "?tab=sale" comes from the sales page

  if (error) return <><Topbar title="Land" /><div className="content"><Empty card title="Could not load this page">{error}</Empty></div></>;
  // The list already knows most of a land, so its page opens at once. Photos, visits and history follow.
  const row = full ? null : rows?.find((x) => x.id === Number(id)) ?? landFromList(Number(id));
  const l: LandDetail | null = full ?? (row ? { ...row, photos: [], visits: [], activity: [] } : null);
  if (!l) return <><Topbar title="Land" /><div className="content"><Skeleton /></div></>;

  const props = l.photos.filter((p) => p.kind === 'property');
  const deeds = l.photos.filter((p) => p.kind === 'deed');
  const nums = phones(l.owner_phone).map(phoneKey).filter((k) => k.length === 9);
  const others = nums.length ? (rows || []).filter((x) => x.id !== l.id && phones(x.owner_phone).some((p) => nums.includes(phoneKey(p)))) : [];
  const cover = full ? props.find((p) => p.is_cover) || props[0] : l.cover_id ? { id: l.cover_id } : undefined;
  const bm = buyers || [], need = needsOf(l), quiet = quietDays(l);
  const view = (list: typeof props, i: number) => viewPhotos(list.map((p) => ({ src: `/media/${p.id}` })), i);

  const setStatus = async (status: string) => {
    const old = l.status;
    changeLand(l.id, { status });
    try { await api(`/api/lands/${l.id}`, { method: 'PUT', body: { status } }); toast('Status: ' + status); }
    catch (err) { toast((err as Error).message, 'err'); changeLand(l.id, { status: old }); }
    refresh();
    if (status === 'Sold') setTab('sale'); // the final price and commission are saved there
  };
  const delLand = async () => {
    if (!(await confirm(`Delete ${l.land_code}?`, 'The land, its visits, photos and sale go to the recycle bin. You can bring them back for 30 days.', 'Delete', true))) return;
    await api(`/api/lands/${l.id}`, { method: 'DELETE' }); toast('Land deleted'); removeLand(l.id); router.push('/admin/lands'); refresh();
  };
  const delVisit = async (vid: number) => {
    if (!(await confirm('Delete visit?', 'The visit note will be removed. Its photos stay on the land.', 'Delete', true))) return;
    await api(`/api/visits/${vid}`, { method: 'DELETE' }); refresh();
  };

  const tabs: [Tab, string, number?][] = [['overview', 'Overview'], ['photos', 'Photos', full ? props.length : l.photo_count], ['deeds', 'Deed photos', full ? deeds.length : l.deed_count], ['docs', 'Documents'],
    ['visits', 'Visits', full ? l.visits.length : l.visit_count], ['buyers', 'Matching buyers', bm.length], ['sale', 'Offers & sale'], ['website', 'Website'], ['history', 'History']];

  return (
    <>
      <Topbar title={`Land ${l.land_code}`}>
        <Link className="btn btn-ghost" href="/admin/lands"><Icon name="back" />All lands</Link>
        <button className="btn btn-line" onClick={() => landForm.open(l)}><Icon name="edit" size={16} />Edit</button>
      </Topbar>
      <div className="content">
        <div className="detail-head">
          {cover ? <img className="cover" src={`/media/${cover.id}?w=480`} alt="" /> : <div className="cover"><Icon name="land" size={30} /></div>}
          <div style={{ minWidth: 0 }}>
            <h2>{titleCase(l.town || l.location || 'Unknown area')}{l.road_facing && <span className="muted" style={{ fontWeight: 600 }}>, {l.road_facing}</span>}</h2>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <span className="code">{l.land_code}</span>
              <select className={`status-select ${statusClass(l.status)}`} value={l.status} onChange={(e) => setStatus(e.target.value)}>{listValues('status').map((s) => <option key={s}>{s}</option>)}</select>
              <b className="mono" style={{ fontSize: '1.1rem' }}>{l.total_price ? money(l.total_price) : 'No price yet'}</b><Negotiable l={l} />{!!l.total_perches && <span>{sizeLabel(l.total_perches)}</span>}
              {l.price_check === 'Check price' && <span className="pill warn">Price to check</span>}
              {!!l.is_public && <span className="pill" style={{ background: 'var(--blue-soft)', color: 'var(--blue)' }}>On website</span>}
            </div>
            <div className="small muted" style={{ marginTop: 6 }}>Added {fmtDate(l.date_added)}{l.created_by_name ? ' by ' + l.created_by_name : ''}, changed {ago(l.updated_at)}{l.updated_by_name ? ' by ' + l.updated_by_name : ''}</div>
          </div>
          <div className="actions">
            {l.owner_phone && <a className="btn btn-primary" href={`tel:${phones(l.owner_phone)[0]?.replace(/\s/g, '')}`}><Icon name="phone" size={16} />Call owner</a>}
            {l.owner_phone && waLink(l.owner_phone) && <a className="btn btn-line wa" href={waLink(l.owner_phone)!} target="_blank" rel="noopener"><Icon name="wa" size={17} />WhatsApp</a>}
            <FollowUp about={{ land_id: l.id, label: `the owner of ${landLabel(l)}` }} />
            <button className="btn btn-line" onClick={() => setPlanOpen(true)}><Icon name="cal" size={16} />Plan a visit</button>
            {full && <PosterButton land={l} />}
            {l.maps_link && <a className="btn btn-line" href={l.maps_link} target="_blank" rel="noopener"><Icon name="map" size={16} />Map</a>}
          </div>
        </div>

        {isSlow(l) && <p className="note slow"><b>Nothing happened here for {quiet} days.</b> Call the owner, plan a visit, or mark the land as dropped.</p>}
        <div className="tabs" role="tablist" ref={tabRow}>
          {tabs.map(([k, t, n]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => withTransition(() => setTab(k))}>{t}{n !== undefined && <span className="n">{n}</span>}</button>)}
        </div>

        <div className="fade-in" key={tab}>
          {tab === 'overview' && (
            <div className="two-col">
              <div className="card">
                {need.length > 0 && !CLOSED_STATUSES.includes(l.status) && <div className="missing"><p><b>Still missing</b> {need.map((n) => NEED_NAMES[n].toLowerCase()).join(', ')}</p><Link className="btn btn-line btn-sm" href={`/admin/lands/complete?land=${l.id}`}>Fill in</Link></div>}
                <Group title="Price and size">
                  <Fact k="Total price">{l.total_price ? money(l.total_price, false) + (l.negotiable ? ', negotiable' : '') : l.negotiable ? 'Negotiable' : ''}</Fact>
                  <Fact k="Price per perch">{l.price_per_perch ? money(l.price_per_perch, false) : ''}</Fact><Fact k="Price per acre">{l.price_per_acre ? money(l.price_per_acre, false) : ''}</Fact>
                  <Fact k="Size">{l.total_perches ? `${num(l.total_perches)} perches${l.total_perches >= 160 ? ` (${sizeLabel(l.total_perches)})` : ''}` : ''}</Fact>
                  <Fact k="Does the price fit the size?">{l.price_check && <span className={`pill ${l.price_check === 'OK' ? 'ok' : 'warn'}`}>{l.price_check === 'OK' ? 'Yes' : 'No, please check'}</span>}</Fact>
                </Group>
                <Group title="Place">
                  <Fact k="Town">{titleCase(l.town)}</Fact><Fact k="City">{titleCase(l.city)}</Fact><Fact k="Road it faces">{l.road_facing}</Fact>
                  <Fact k="Exact place (only for staff)">{titleCase(l.location)}</Fact><Fact k="From Kurunegala">{l.distance_km != null ? l.distance_km + ' km' : ''}</Fact>
                  <Fact k="Google Maps">{l.maps_link && <a href={l.maps_link} target="_blank" rel="noopener">Open the map</a>}</Fact>
                  <Fact k="On the dashboard map"><Link href={`/admin?place=${l.id}`}>{l.lat != null ? 'Yes, move the pin' : 'Not yet, put it on the map'}</Link></Fact>
                </Group>
                <Group title="Property"><Fact k="Property type">{l.property_type}</Fact><Fact k="Deed type">{l.deed_type}</Fact></Group>
                <Group title={me.super ? 'Owner and source' : 'Source'}>
                  {me.super && <><Fact k="Owner">{titleCase(l.owner_name)}</Fact><Fact k="Owner phone">{l.owner_phone && <TelLinks phone={l.owner_phone} />}</Fact></>}<Fact k="How we found it">{sourceName(l.lead_source)}</Fact>
                </Group>
                {l.selling_points && <div style={{ padding: 16 }}><h3>Good points</h3>
                  <div className="chips" style={{ marginTop: 8 }}>{splitList(l.selling_points).map((s) => <span key={s} className="pill plain ok">{s}</span>)}</div></div>}
                {l.notes && <div style={{ padding: '0 16px 16px' }}><h3>Notes (only for staff)</h3>
                  <p style={{ whiteSpace: 'pre-line', margin: '6px 0 0' }}>{l.notes}</p></div>}
              </div>
              <div style={{ display: 'grid', gap: 16 }}>
                <div className="card card-pad"><h3>At a glance</h3>
                  {full && l.views && <p className="views"><b>{l.views.month}</b> website view{l.views.month === 1 ? '' : 's'} in the last 30 days, <b>{l.views.all}</b> in total, <b>{l.views.inquiries}</b> inquir{l.views.inquiries === 1 ? 'y' : 'ies'}</p>}
                  <div className="counts" style={{ fontSize: '.9rem', gap: 16, flexWrap: 'wrap' }}>
                    <span><Icon name="visit" size={15} />{full ? props.length : l.photo_count} photos</span><span><Icon name="deed" size={15} />{full ? deeds.length : l.deed_count} deed photos</span><span><Icon name="pin" size={15} />{full ? l.visits.length : l.visit_count} visits</span></div>
                  {l.visits[0] ? <p className="small" style={{ margin: '12px 0 0' }}>Last visit {fmtDate(l.visits[0].visit_date)} by {l.visits[0].user_name || '—'}</p>
                    : !l.visit_count && <p className="small muted" style={{ margin: '12px 0 0' }}>Not visited yet.</p>}
                  {props.length > 0 && <div className="mini-photos" style={{ marginTop: 12 }}>{props.slice(0, 6).map((p, i) => <img key={p.id} src={`/media/${p.id}?w=480`} alt="" onClick={() => view(props, i)} />)}</div>}
                </div>
                {me.super && (l.owner_phone || l.owner_name) && <div className="card card-pad"><h3>Other lands of this owner</h3>
                  {others.length ? <ul className="own-lands">{others.map((o) => <li key={o.id}><Link href={`/admin/lands/${o.id}`}><b>{landLabel(o)}</b><span>{[o.total_perches ? sizeLabel(o.total_perches) : '', o.total_price ? money(o.total_price) : ''].filter(Boolean).join(', ')}</span></Link><StatusPill s={o.status} /></li>)}</ul>
                    : <p className="small muted" style={{ margin: 0 }}>None yet.</p>}
                  <button className="btn btn-line btn-sm" style={{ marginTop: 12 }} onClick={() => landForm.openFor(l)}><Icon name="plus" size={15} />Add another land of this owner</button></div>}
                <div className="card card-pad"><h3>Best buyer matches</h3>
                  {bm.length ? bm.slice(0, 3).map((m) => <BuyerMatchRow key={m.buyer.id} m={m} land={l} />) : buyers && <p className="small muted" style={{ margin: 0 }}>No active buyer fits this land yet.</p>}</div>
                {full && <PriceHistory land={l} />}
                {isAdmin && <button className="btn btn-ghost btn-sm del" onClick={delLand}><Icon name="trash" size={15} />Delete this land</button>}
              </div>
            </div>
          )}
          {!full && tab !== 'overview' && tab !== 'buyers' && <Skeleton />}
          {full && tab === 'docs' && <DocsPanel land={l} />}
          {full && tab === 'sale' && <SalePanel land={l} />}
          {full && tab === 'photos' && <PhotoSection land={l} kind="property" />}
          {full && tab === 'deeds' && <PhotoSection land={l} kind="deed" />}
          {full && tab === 'visits' && (
            <div className="card card-pad">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}><h3 style={{ margin: 0 }}>Site visits</h3>
                <button className="btn btn-primary btn-sm" onClick={() => setVisitOpen(true)}><Icon name="plus" size={15} />Log a visit</button></div>
              {l.visits.length ? <div className="timeline">{l.visits.map((x) => {
                const ph = l.photos.filter((p) => p.visit_id === x.id);
                return (
                  <div key={x.id} className="tl"><span className="dot" /><div>
                    <b>{x.user_name || 'Someone'}</b> <span className="when">· {fmtDate(x.visit_date)}</span>
                    {x.lat != null && <> <a className="small" href={`https://www.google.com/maps?q=${x.lat},${x.lng}`} target="_blank" rel="noopener">GPS ↗</a></>}
                    <p>{x.notes || 'No notes'}</p>
                    {ph.length > 0 && <div className="mini-photos">{ph.map((p) => <img key={p.id} src={`/media/${p.id}?w=480`} alt="" title={p.kind}
                      onClick={() => viewPhotos(l.photos.map((q) => ({ src: `/media/${q.id}`, caption: q.kind })), l.photos.findIndex((q) => q.id === p.id))} />)}</div>}
                    {isAdmin && <button className="btn btn-ghost btn-sm" style={{ marginTop: 6 }} onClick={() => delVisit(x.id)}>Delete visit</button>}
                  </div></div>
                );
              })}</div> : <Empty title="No visits yet">The field team logs visits from the field app.</Empty>}
            </div>
          )}
          {tab === 'buyers' && (
            <div className="card card-pad"><h3>Buyers whose needs fit this land</h3>
              {bm.length ? bm.map((m) => <BuyerMatchRow key={m.buyer.id} m={m} land={l} />) : <Empty title="No matching buyers">Add buyers in the Buyers page. Matches appear here automatically.</Empty>}</div>
          )}
          {full && tab === 'website' && <WebsiteTab land={l} hasWebPhoto={props.some((p) => p.show_public)} hasPhotos={props.length > 0} />}
          {full && tab === 'history' && (
            <div className="card card-pad">{l.activity.length ? <div className="timeline">{l.activity.map((a) => (
              <div key={a.id} className="tl"><span className="dot" /><div>
                <b>{a.action}</b> <span className="when">· {a.user_name || 'System'} · {ago(a.created_at)}</span>{a.details && <p className="small">{a.details.replace(/—/g, 'empty')}</p>}</div></div>
            ))}</div> : <Empty title="No history" />}</div>
          )}
        </div>
      </div>
      <TaskModal type="visit" open={planOpen} onClose={() => setPlanOpen(false)} about={{ land_id: l.id, label: landLabel(l) }} />
      <VisitModal land={l} open={visitOpen} onClose={() => setVisitOpen(false)} />
    </>
  );
}

function PriceHistory({ land: l }: { land: LandDetail }) {
  const steps = [...(l.prices || [])].reverse();
  if (!steps.length) return null;
  return <div className="card card-pad"><h3>Price history</h3><ul className="rows prices">{steps.map((p, i) => {
    const old = steps[i + 1]?.price, change = old && p.price ? Math.round((p.price / old - 1) * 1000) / 10 : 0;
    return <li key={p.at + i}><div className="grow"><b className="mono">{p.price != null ? money(p.price, false) : 'Price removed'}</b><small>{fmtDate(p.at)}{p.by ? ` by ${p.by}` : ''}{i === steps.length - 1 ? ', first price' : ''}</small></div>
      {change !== 0 && <span className={`pill ${change < 0 ? 'ok' : 'warn'}`}>{Math.abs(change)}% {change < 0 ? 'lower' : 'higher'}</span>}</li>; })}</ul></div>;
}

function WebsiteTab({ land: l, hasPhotos, hasWebPhoto }: { land: LandDetail; hasPhotos: boolean; hasWebPhoto: boolean }) {
  const { toast, confirm } = useFeedback();
  const { refresh } = useStaff();
  const [pub, setPub] = useState(!!l.is_public);
  const [title, setTitle] = useState(l.public_title || '');
  const [desc, setDesc] = useState(l.public_description || '');
  const [legal, setLegal] = useState<Record<string, CheckState | ''>>(() => readChecks(l.legal_checks));
  useEffect(() => { setPub(!!l.is_public); }, [l.is_public]);

  const write = async () => {
    if (desc.trim() && !(await confirm('Replace the description?', 'The text in the box is replaced by a new one, made from the details of this land.', 'Replace it'))) return;
    setDesc(describeLand(l));
  };
  const save = async () => {
    // Only what was changed here, so it never undoes what a colleague saved in the meantime
    const body: Record<string, unknown> = { is_public: pub };
    if (title !== (l.public_title || '')) body.public_title = title;
    if (desc !== (l.public_description || '')) body.public_description = desc;
    if (JSON.stringify(legal) !== JSON.stringify(readChecks(l.legal_checks))) body.legal_checks = legal;
    try {
      await api(`/api/lands/${l.id}`, { method: 'PUT', body });
      toast(pub ? 'Published on website' : 'Saved (not on website)'); refresh();
    } catch (err) { toast((err as Error).message, 'err'); }
  };
  const checks: [boolean, string][] = [[hasPhotos, 'Has property photos'], [hasWebPhoto, 'At least one photo marked "Web"'], [!!l.total_price, 'Total price is set'],
    [!!l.total_perches, 'Size is set'], [l.price_check !== 'Check price', 'Price check is OK'], [!!l.deed_type, 'Deed type is set'], [!['Sold', 'Dropped'].includes(l.status), 'Status is not Sold / Dropped']];
  return (
    <div className="two-col">
      <div className="card card-pad">
        <h3>Show this land on the public website</h3>
        <label className="switch" style={{ marginBottom: 18 }}><input type="checkbox" checked={pub} onChange={(e) => setPub(e.target.checked)} /><span className="track" />Published on website</label>
        <div className="field" style={{ marginBottom: 12 }}><label>Website title</label>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={`Automatic, e.g. ${sizeLabel(l.total_perches)} land in ${titleCase(l.town || '')}`} /></div>
        <div className="field" style={{ marginBottom: 12 }}><label>Description for buyers</label>
          <textarea rows={6} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Describe the land for buyers. Do not include the owner's name or phone." />
          <button type="button" className="btn btn-line btn-sm" style={{ justifySelf: 'start' }} onClick={write}><Icon name="edit" size={14} />Write it for me</button><span className="hint">Made from the details of this land. Read it, correct it if needed, then save.</span></div>
        {'legal_checks' in l && <><h3 style={{ marginTop: 22 }}>Legal checks</h3>
        <p className="small muted" style={{ marginTop: 0 }}>Buyers see these on the website once at least one is &quot;Checked&quot;. Choose it only when the sentence below the name is true for this land.</p>
        {LEGAL_CHECKS.map((c) => (
          <div key={c.key} style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 14px', alignItems: 'center', justifyContent: 'space-between', padding: '8px 0' }}>
            <label htmlFor={`legal-${c.key}`} style={{ flex: '1 1 220px' }}><b>{c.title}</b><br /><span className="small muted">{c.done}</span></label>
            <div className="field"><select id={`legal-${c.key}`} value={legal[c.key] ?? ''} onChange={(e) => setLegal((s) => ({ ...s, [c.key]: e.target.value as CheckState | '' }))}>
              <option value="">Not started</option><option value="open">In progress</option><option value="done">Checked</option></select></div>
          </div>))}</>}
        <button className="btn btn-primary" style={{ marginTop: 14 }} onClick={save}>Save website details</button>
        {!!l.is_public && <> <a className="btn btn-line" href={`/land/${encodeURIComponent(l.land_code)}`} target="_blank">View on website ↗</a></>}
      </div>
      <div className="card card-pad"><h3>Before publishing</h3>
        {checks.map(([ok, t]) => (
          <div key={t} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '6px 0' }}>
            <span style={{ color: ok ? 'var(--green)' : 'var(--red)' }}><Icon name={ok ? 'check' : 'x'} size={17} sw={2.6} /></span>{t}</div>))}
        <p className="small muted">The website never shows the owner&apos;s name, phone, exact location, notes or deed photos.</p>
      </div>
    </div>
  );
}
