'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { fmtDate, money, sizeLabel, sourceName, stageOf, titleCase, waLink } from '@/lib/util';
import type { Buyer, Land, MatchResult } from '@/lib/types';
import { Topbar } from '@/components/admin/Shell';
import { FollowUp, tel, TaskModal } from '@/components/admin/Tasks';
import { landText } from '@/components/admin/share';
import BuyerForm from '@/components/admin/BuyerForm';
import Icon from '@/components/staff/Icon';
import { useApi } from '@/components/staff/Staff';
import { Empty, Ring, Skeleton, StatusPill, v } from '@/components/staff/bits';

type Match = MatchResult & { land: Land & { cover_id: number | null } };

export default function BuyerPage() {
  const { id } = useParams<{ id: string }>();
  const { data, error } = useApi<{ buyer: Buyer; matches: Match[] }>(`/api/buyers/${id}/matches`);
  const [open, setOpen] = useState(false);
  const [plan, setPlan] = useState(false);
  if (error) return <><Topbar title="Buyer" /><div className="content"><Empty card title="Could not load this page">{error}</Empty></div></>;
  if (!data) return <><Topbar title="Buyer" /><div className="content"><Skeleton /></div></>;
  const { buyer: b, matches } = data;
  const need: [string, string][] = [
    ['Budget', b.budget_max ? `${b.budget_min ? money(b.budget_min) + ' – ' : 'up to '}${money(b.budget_max)}` : 'Any'],
    ['Size', b.perches_min || b.perches_max ? `${b.perches_min || 0} – ${b.perches_max || '∞'} perches` : 'Any'],
    ['Type', b.property_types || 'Any'], ['Areas', b.areas || 'Any'], ['Max distance', b.max_distance_km ? b.max_distance_km + ' km' : 'Any'], ['Must have', b.must_have || '—']];
  return (
    <>
      <Topbar title={b.name}>
        <Link className="btn btn-ghost" href="/admin/buyers"><Icon name="back" />All buyers</Link>
        <button className="btn btn-line" onClick={() => setOpen(true)}><Icon name="edit" size={16} />Edit</button>
        {b.phone && <a className="btn btn-primary" href={tel(b.phone)}><Icon name="phone" size={16} />Call</a>}
      </Topbar>
      <div className="content">
        <div className="under-title"><span className={`pill st-${stageOf(b).toLowerCase()}`}>{stageOf(b)}</span>
          <FollowUp small about={{ buyer_id: b.id, label: b.name }} /><button className="btn btn-line btn-sm" onClick={() => setPlan(true)}><Icon name="cal" size={14} />Plan a visit</button>
          {waLink(b.phone) && <a className="btn btn-line btn-sm wa" href={waLink(b.phone)!} target="_blank" rel="noopener"><Icon name="wa" size={15} />WhatsApp</a>}</div>
        <div className="two-col">
        <div className="card card-pad"><h3>Best matching lands <span className="muted small" style={{ fontWeight: 600 }}>· {matches.length} found</span></h3>
          <div className="stagger">{matches.length ? matches.map((m, i) => (
            <div key={m.land.id} className="match-wrap" style={v({ '--i': i })}><Link className="match-row" href={`/admin/lands/${m.land.id}`}>
              <Ring pct={m.pct} />
              {m.land.cover_id ? <img className="thumb" src={`/media/${m.land.cover_id}?w=160`} alt="" /> : <div className="thumb"><Icon name="land" size={18} /></div>}
              <div style={{ minWidth: 0, flex: 1 }}><b>{m.land.land_code} · {titleCase(m.land.town || m.land.location || '')}</b> <span className="small muted">{m.land.road_facing || ''}</span>
                <div className="small">{sizeLabel(m.land.total_perches)} · <b>{money(m.land.total_price)}</b> · {m.land.property_type || ''} <StatusPill s={m.land.status} /></div>
                <div className="reasons">{m.reasons.map((r) => <span key={r}>{r}</span>)}{m.misses.map((r) => <span key={r} className="miss">{r}</span>)}</div></div>
            </Link>{waLink(b.phone) && <a className="icon-btn wa" href={waLink(b.phone, landText(m.land, b.name))!} target="_blank" rel="noopener" title="Send this land on WhatsApp" aria-label={`Send ${m.land.land_code} to ${b.name} on WhatsApp`}><Icon name="wa" size={20} /></a>}</div>
          )) : <Empty title="No good matches yet">New lands are checked automatically — try widening the budget or areas.</Empty>}</div></div>
        <div className="card card-pad"><h3>What {b.name.split(' ')[0]} needs</h3>
          <div className="facts" style={{ gridTemplateColumns: '1fr' }}>{need.map(([k, val]) => <div key={k}><small>{k}</small><b>{val}</b></div>)}</div>
          {b.notes && <p style={{ whiteSpace: 'pre-line' }}>{b.notes}</p>}
          <p className="small muted">Stage: {stageOf(b)} · Source: {sourceName(b.source) || '—'} · Added {fmtDate(b.created_at)}</p></div>
      </div></div>
      <TaskModal type="visit" open={plan} onClose={() => setPlan(false)} about={{ buyer_id: b.id, label: b.name }} />
      <BuyerForm buyer={b} open={open} onClose={() => setOpen(false)} />
    </>
  );
}
