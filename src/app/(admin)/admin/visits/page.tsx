'use client';
import Link from 'next/link';
import { useState } from 'react';
import { fmtDate, titleCase } from '@/lib/util';
import type { VisitFeedRow } from '@/lib/types';
import { Topbar } from '@/components/admin/Shell';
import VisitCalendar from '@/components/admin/VisitCalendar';
import { useFeedback } from '@/components/staff/Feedback';
import { useApi } from '@/components/staff/Staff';
import { Empty, Skeleton, v } from '@/components/staff/bits';

export default function VisitsPage() {
  const { data: visits, error } = useApi<VisitFeedRow[]>('/api/visits');
  const { viewPhotos } = useFeedback();
  const [show, setShow] = useState<'calendar' | 'log'>('calendar');
  return (
    <>
      <Topbar title="Site visits" note="Planned visits, and what the team saw on each land." />
      <div className="content">
        {error ? <Empty card title="Could not load this page">{error}</Empty> : !visits ? <Skeleton /> : <>
          <div className="quick">{([['calendar', 'Calendar'], ['log', 'Notes and photos']] as const).map(([k, t]) => <button key={k} className={`chip${show === k ? ' on' : ''}`} aria-pressed={show === k} onClick={() => setShow(k)}>{t}</button>)}</div>
          {show === 'calendar' ? <VisitCalendar visits={visits} /> : <div className="card card-pad">{visits.length ? <div className="timeline stagger">{visits.map((x, i) => (
            <div key={x.id} className="tl" style={v({ '--i': i })}><span className="dot" /><div>
              <b>{x.user_name || 'Someone'}</b> visited <Link href={`/admin/lands/${x.land_id}`}><b>{x.land_code}</b> · {titleCase(x.town || x.location || '')}</Link>
              <span className="when"> · {fmtDate(x.visit_date)}</span> <span className="small muted">{x.photo_count} photos · {x.deed_count} deed</span>
              <p>{x.notes || 'No notes'}</p>
              {x.photos.length > 0 && <div className="mini-photos">{x.photos.map((p, j) => <img key={p.id} src={`/media/${p.id}?w=160`} alt=""
                onClick={() => viewPhotos(x.photos.map((q) => ({ src: `/media/${q.id}`, caption: q.kind })), j)} />)}</div>}
            </div></div>
          ))}</div> : <Empty title="No site visits yet">Your field team logs visits and photos from the field app on their phones.</Empty>}</div>}
        </>}
      </div>
    </>
  );
}
