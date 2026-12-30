'use client';
import Link from 'next/link';
import { fmtDate, titleCase } from '@/lib/util';
import type { VisitFeedRow } from '@/lib/types';
import { useApi, useStaff } from '@/components/staff/Staff';
import { Empty } from '@/components/staff/bits';
import { FieldError, FieldSkeleton } from '@/components/field/FieldShell';
import WaitingVisits from '@/components/field/WaitingVisits';

export default function MyVisits() {
  const { me } = useStaff();
  const { data: visits, error } = useApi<VisitFeedRow[]>('/api/visits?mine=1');
  const list = visits || [];
  const week = list.filter((x) => (Date.now() - new Date(x.visit_date).getTime()) / 86400000 < 7).length;
  const photos = list.reduce((a, x) => a + x.photo_count + x.deed_count, 0);
  return (
    <>
      <header className="f-head"><div className="row"><div style={{ flex: 1 }}><div className="hello">{me.name}</div><h1>My visits</h1></div></div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8, marginTop: 12, textAlign: 'center' }}>
          {([[list.length, 'Total visits'], [week, 'This week'], [photos, 'Photos sent']] as const).map(([n, t]) => (
            <div key={t} style={{ background: 'rgba(255,255,255,.12)', borderRadius: 14, padding: 10 }}><b style={{ fontSize: '1.4rem', display: 'block' }}>{n}</b><span style={{ fontSize: '.86rem', opacity: 0.95, fontWeight: 600 }}>{t}</span></div>))}
        </div></header>
      <WaitingVisits />
      {error ? <FieldError msg={error} /> : !visits ? <FieldSkeleton /> : (
        <div className="f-list">{list.length ? list.map((x, i) => (
          <Link key={x.id} className="f-card fade-in" style={{ animationDelay: `${Math.min(i, 12) * 30}ms`, gridTemplateColumns: '1fr' }} href={`/field/land?id=${x.land_id}`}>
            <div><div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><b>{titleCase(x.town || x.location || '')}</b><span className="code">{x.land_code}</span></div>
              <div className="line">{fmtDate(x.visit_date)}, {x.photo_count} photo{x.photo_count === 1 ? '' : 's'}, {x.deed_count} deed</div>
              {x.notes && <div className="small" style={{ marginTop: 6, color: 'var(--ink-2)' }}>{x.notes.slice(0, 140)}</div>}
              {x.photos.length > 0 && <div style={{ display: 'flex', gap: 6, marginTop: 8, overflow: 'hidden' }}>{x.photos.slice(0, 5).map((p) =>
                <img key={p.id} src={`/media/${p.id}?w=160`} alt="" style={{ width: 54, height: 54, borderRadius: 10, objectFit: 'cover' }} loading="lazy" />)}</div>}</div>
          </Link>
        )) : <Empty title="No visits yet">Open a land and tap &quot;Start visit&quot;.</Empty>}</div>
      )}
    </>
  );
}
