import Link from 'next/link';
import type { CSSProperties } from 'react';
import type { PublicLand } from '@/lib/types';
import { publicMoney, sizeLabel } from '@/lib/util';
import { CameraIcon, NoPhoto, PinIcon, RoadIcon, SizeIcon } from './icons';

export default function LandCard({ land: l, index = 0, transitionName = true }: { land: PublicLand; index?: number; transitionName?: boolean }) {
  // CSS view-transition names must be unique on the page, so only one card per land gets one.
  const vt: CSSProperties | undefined = transitionName ? { viewTransitionName: `land-${l.code}` } : undefined;
  return (
    <Link data-tilt className="card reveal" style={{ '--i': index % 6 } as CSSProperties} href={`/land/${encodeURIComponent(l.code)}`}>
      <div className="card-media">
        {l.photos[0] ? <img src={`${l.photos[0]}?w=1000`} alt={l.title} loading="lazy" style={vt} /> : <div className="placeholder" style={vt}><NoPhoto size={l.perches ? sizeLabel(l.perches, true) : undefined} /></div>}
        <span className={`badge${l.status === 'Under offer' ? ' offer' : ''}`}>{l.status === 'Under offer' ? 'Under offer' : l.property_type || 'Property'}</span>
        {l.photos.length > 1 && <span className="photo-count"><CameraIcon /> {l.photos.length}</span>}
      </div>
      <div className="card-body">
        <div className="price">{publicMoney(l.total_price)}{l.price_per_perch ? <small>{publicMoney(l.price_per_perch)}/perch</small> : null}</div>
        <h3>{l.title}</h3>
        <div className="meta">
          {l.perches ? <span><SizeIcon />{sizeLabel(l.perches, true)}</span> : null}
          {l.road && <span><RoadIcon />{l.road}</span>}
          {l.distance_km != null && <span><PinIcon />{l.distance_km} km to town</span>}
        </div>
        <div className="tags">{l.selling_points.slice(0, 3).map((t) => <span key={t} className="tag">{t}</span>)}</div>
      </div>
    </Link>
  );
}
