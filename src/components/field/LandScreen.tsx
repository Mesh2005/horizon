'use client';
import Link from 'next/link';
import { useState } from 'react';
import { fmtDate, money, phones, sizeLabel, titleCase } from '@/lib/util';
import type { LandDetail, LandRow, Photo } from '@/lib/types';
import Icon from '@/components/staff/Icon';
import { useFeedback } from '@/components/staff/Feedback';
import { useApi, useStaff } from '@/components/staff/Staff';
import { Negotiable, StatusPill, TelLinks } from '@/components/staff/bits';
import { FieldError, FieldSkeleton } from '@/components/field/FieldShell';

export default function LandScreen({ id }: { id: string }) {
  const { me } = useStaff();
  const { data: l, error } = useApi<LandDetail>(`/api/lands/${id}`);
  const { viewPhotos } = useFeedback();
  const [slide, setSlide] = useState(0);
  const { data: lands } = useApi<LandRow[]>('/api/lands');
  const row = lands?.find((x) => String(x.id) === id);
  if (error && row) return <NoDetails l={row} />;
  if (error) return <FieldError msg={error} />;
  if (!l) return <FieldSkeleton />;

  const props = l.photos.filter((p) => p.kind === 'property');
  const deeds = l.photos.filter((p) => p.kind === 'deed');
  const firstPhone = phones(l.owner_phone)[0];
  const gal = (list: Photo[], i: number) => viewPhotos(list.map((p) => ({ src: `/media/${p.id}` })), i);
  const mapSearch = `https://www.google.com/maps/search/${encodeURIComponent([l.location, l.town, l.city || 'Kurunegala'].filter(Boolean).join(', '))}`;

  return (
    <>
      <div className="f-top">
        <div className="carousel" onScroll={(e) => setSlide(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
          {props.length ? props.map((p, i) => <img key={p.id} src={`/media/${p.id}?w=1000`} alt="" loading={i ? 'lazy' : undefined} onClick={() => gal(props, i)} />)
            : <div className="none"><div><Icon name="visit" size={44} sw={1.6} /><div style={{ marginTop: 8 }}>No photos yet</div></div></div>}
        </div>
        <Link className="back" href="/field" aria-label="Back"><Icon name="back" size={22} sw={2.4} /></Link>
        {props.length > 1 && <span className="count">{slide + 1} / {props.length}</span>}
      </div>
      <div className="f-body">
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6 }}><span className="code">{l.land_code}</span><StatusPill s={l.status} /></div>
        <h2>{titleCase(l.town || l.location || 'Unknown area')}</h2>
        <div className="muted" style={{ fontWeight: 600 }}>{[titleCase(l.location || ''), l.road_facing, l.distance_km != null ? `${l.distance_km} km from Kurunegala` : ''].filter(Boolean).join(', ')}</div>
        <div className="f-actions">
          {me.super && (firstPhone ? <a className="btn btn-primary" href={`tel:${firstPhone.replace(/\s/g, '')}`}><Icon name="phone" size={18} />Call owner</a>
            : <span className="btn btn-line" style={{ opacity: 0.5 }}>No phone</span>)}
          <a className="btn btn-line" href={l.maps_link || mapSearch} target="_blank" rel="noopener"><Icon name="map" size={18} />{l.maps_link ? 'Directions' : 'Find on map'}</a>
        </div>
        <div className="f-kv">
          {me.super && <><div><small>Owner</small><b>{titleCase(l.owner_name || 'Not known yet')}</b></div><div><small>Phone</small><b><TelLinks phone={l.owner_phone} /></b></div></>}
          <div><small>Size</small><b>{l.total_perches ? sizeLabel(l.total_perches) : 'Not known yet'}</b></div><div><small>Price</small><b>{l.total_price ? money(l.total_price) : 'Not known yet'}</b> <Negotiable l={l} /></div>
          <div><small>Type</small><b>{l.property_type || 'Not known yet'}</b></div><div><small>Deed</small><b>{l.deed_type || 'Not known yet'}</b></div>
        </div>
        {l.notes && <div className="card card-pad" style={{ whiteSpace: 'pre-line' }}><small className="muted" style={{ fontWeight: 700 }}>Notes</small><br />{l.notes}</div>}
        <div className="f-section"><h3>Property photos <span className="muted small">{props.length}</span></h3>
          {props.length ? <div className="f-grid">{props.map((p, i) => <img key={p.id} src={`/media/${p.id}?w=480`} alt="" loading="lazy" onClick={() => gal(props, i)} />)}</div>
            : <p className="muted small" style={{ margin: 0 }}>None yet. Add them in a visit.</p>}</div>
        <div className="f-section"><h3>Deed photos <span className="muted small">{deeds.length}</span></h3>
          {deeds.length ? <div className="f-grid">{deeds.map((p, i) => <img key={p.id} src={`/media/${p.id}?w=480`} alt="" loading="lazy" onClick={() => gal(deeds, i)} />)}</div>
            : <p className="muted small" style={{ margin: 0 }}>No deed photos yet.</p>}</div>
        <div className="f-section"><h3>Visits <span className="muted small">{l.visits.length}</span></h3>
          {l.visits.length ? l.visits.map((x) => (
            <div key={x.id} className="card card-pad" style={{ marginBottom: 8 }}><b>{x.user_name || 'Someone'}</b> <span className="muted small">{fmtDate(x.visit_date)}</span>
              <p style={{ margin: '6px 0 0', whiteSpace: 'pre-line' }}>{x.notes || 'No notes'}</p></div>
          )) : <p className="muted small" style={{ margin: 0 }}>Nobody has visited yet.</p>}</div>
        <div style={{ height: 70 }} />
      </div>
      <Link className="fab" href={`/field/visit?land=${l.id}`}><Icon name="visit" size={20} sw={2.2} />Start visit</Link>
    </>
  );
}

/** Without internet, a land that was not opened before shows what the list knows about it. A visit can start all the same. */
const NoDetails = ({ l }: { l: LandRow }) => (
  <>
    <header className="f-head"><div className="row"><Link className="icon-btn" href="/field" aria-label="Back"><Icon name="back" size={20} sw={2.4} /></Link>
      <div style={{ flex: 1 }}><div className="hello">{l.land_code}</div><h1>{titleCase(l.town || l.location || 'Unknown area')}</h1></div></div></header>
    <div className="f-body"><p className="muted">No internet. The photos and notes of this land show when you are back online. You can start a visit now.</p>
      <div className="f-kv"><div><small>Size</small><b>{l.total_perches ? sizeLabel(l.total_perches) : 'Not known yet'}</b></div><div><small>Price</small><b>{l.total_price ? money(l.total_price) : 'Not known yet'}</b></div></div></div>
    <Link className="fab" href={`/field/visit?land=${l.id}`}><Icon name="visit" size={20} sw={2.2} />Start visit</Link>
  </>
);
