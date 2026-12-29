import Link from 'next/link';
import type { CSSProperties } from 'react';
import type { PublicLand } from '@/lib/types';
import { publicMoney, sizeLabel } from '@/lib/util';
import { CameraIcon, NoPhoto, PinIcon, RoadIcon, SizeIcon } from './icons';

export default function LandCard({ land: l, index = 0, transitionName = true }: { land: PublicLand; index?: number; transitionName?: boolean }) {
  // CSS view-transition names must be unique on the page, so only one card per land gets one.
  const vt: CSSProperties | undefined = transitionName ? { viewTransitionName: `land-${l.code}` } : undefined;
  return (
    <Link className="card reveal" style={{ '--i': index % 6 } as CSSProperties} href={`/land/${encodeURIComponent(l.code)}`}>
      <div className="card-media">
        {l.photos[0] ? <img src={`${l.photos[0]}?w=1000`} alt={l.title} loading="lazy" style={vt} /> : <div className="placeholder" style={vt}><NoPhoto size={l.perches ? sizeLabel(l.perches, true) : undefined} /></div>}
        <span className={`badge${l.status === 'Under offer' ? ' offer' : ''}`}>{l.status === 'Under offer' ? 'Under offer' : l.property_type || 'Property'}</span>
        {l.photos.length > 1 && <span className="photo-count"><CameraIcon /> {l.photos.length}</span>}
      </div>
      <div className="card-body">
        <h3>{l.title}</h3>
        {l.town && <p className="place">{[...new Set([l.town, l.city])].filter(Boolean).join(', ')}</p>}
        <div className="price">{publicMoney(l.total_price)}{l.negotiable && <em className="nego">Negotiable</em>}{l.price_per_perch ? <small>{publicMoney(l.price_per_perch)} per perch</small> : null}</div>
        <div className="meta">
          {l.perches ? <span><SizeIcon />{sizeLabel(l.perches, true)}</span> : null}
          {l.road && <span><RoadIcon />{l.road}</span>}
          {l.distance_km != null && <span><PinIcon />{l.distance_km} km to town</span>}
        </div>
        <span className="explore-more">Explore more<i aria-hidden="true" /></span>
      </div>
    </Link>
  );
}
