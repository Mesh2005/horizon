'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { amend, api, warm } from '@/lib/client/api';
import { money, phoneKey, stageOf, STAGES, waLink } from '@/lib/util';
import type { Buyer } from '@/lib/types';
import { Topbar } from '@/components/admin/Shell';
import Board from '@/components/admin/Board';
import BuyerForm from '@/components/admin/BuyerForm';
import Icon from '@/components/staff/Icon';
import { useFeedback } from '@/components/staff/Feedback';
import { useApi, useStaff } from '@/components/staff/Staff';
import { Empty, Skeleton, TelLinks, v } from '@/components/staff/bits';

const budget = (b: Buyer) => (b.budget_max ? `${b.budget_min ? money(b.budget_min) + ' to ' : 'Up to '}${money(b.budget_max)}` : 'Any budget');
const size = (b: Buyer) => (b.perches_min || b.perches_max ? `${b.perches_min || 0} to ${b.perches_max || 'any'} perches` : 'Any size');

export default function BuyersPage() {
  const { data: buyers, error } = useApi<Buyer[]>('/api/buyers');
  const { refresh } = useStaff();
  const { toast } = useFeedback();
  const [open, setOpen] = useState(false);
  const [board, setBoard] = useState(false);
  const [q, setQ] = useState('');
  const [stage, setStage] = useState('looking');
  const [price, setPrice] = useState('');
  const router = useRouter();
  useEffect(() => setBoard(localStorage.getItem('hz.pipeline') === '1'), []);
  const view = (b: boolean) => { setBoard(b); localStorage.setItem('hz.pipeline', b ? '1' : '0'); };

  const found = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean), digits = q.replace(/\D/g, ''), mn = parseFloat(price) * 1e6;
    return (buyers || []).filter((b) => {
      const hay = [b.name, b.phone, b.email, b.areas, b.property_types, b.must_have, b.notes, b.source].join(' ').toLowerCase();
      if (words.length && !words.every((w) => hay.includes(w)) && !(digits.length >= 9 && !!b.phone && phoneKey(b.phone) === phoneKey(digits))) return false;
      return !mn || ((b.budget_max == null || b.budget_max >= mn) && (b.budget_min == null || b.budget_min <= mn));
    });
  }, [buyers, q, price]);
  const closed = (b: Buyer) => ['Bought', 'Lost'].includes(stageOf(b));
  const list = found.filter((b) => (stage === 'all' ? true : stage === 'looking' ? !closed(b) : stageOf(b) === stage));
  const move = async (b: Buyer, to: string) => {
    amend<Buyer[]>('/api/buyers', (l) => l.map((x) => (x.id === b.id ? { ...x, stage: to, status: to === 'Bought' ? 'Bought' : to === 'Lost' ? 'Closed' : 'Active' } : x)));
    try { await api(`/api/buyers/${b.id}/stage`, { method: 'PUT', body: { stage: to } }); toast(`${b.name} → ${to}`); } catch (e) { toast((e as Error).message, 'err'); }
    refresh();
  };
  return (
    <>
      <Topbar title="Buyers" note="People who look for land, and the lands that fit them."><button className="btn btn-primary" onClick={() => setOpen(true)}><Icon name="plus" />Add buyer</button></Topbar>
      <div className="content">
        {error ? <Empty card title="Could not load this page">{error}</Empty> : !buyers ? <Skeleton /> : <>
          <div className="toolbar">
            <label className="search field" style={{ gap: 0 }}><Icon name="search" size={17} /><input className="input" type="search" aria-label="Search buyers" placeholder="Search name, phone, area, notes…" value={q} autoComplete="off" onChange={(e) => setQ(e.target.value)} /></label>
            <input className="input price-in" inputMode="decimal" aria-label="Can pay this price, in million rupees" placeholder="Can pay (Rs. Mn)" value={price} onChange={(e) => setPrice(e.target.value)} />
          </div>
          <div className="quick"><span className="types-pick view-pick" role="group" aria-label="View"><button aria-pressed={!board} onClick={() => view(false)}><Icon name="sheet" size={15} />List</button><button aria-pressed={board} onClick={() => view(true)}><Icon name="board" size={15} />Pipeline</button></span>
            {!board && [['looking', 'Still looking'], ...STAGES.map((s) => [s, s]), ['all', 'All']].map(([k, t]) => <button key={k} className={`chip${stage === k ? ' on' : ''}`} aria-pressed={stage === k} onClick={() => setStage(k)}>{t} {found.filter((b) => (k === 'all' ? true : k === 'looking' ? !closed(b) : stageOf(b) === k)).length}</button>)}</div>
          {board ? <Board columns={[...STAGES]} items={found} columnOf={stageOf} name={(b) => b.name} onMove={move} card={(b) => <Link href={`/admin/buyers/${b.id}`} draggable={false}><b>{b.name}</b><small>{b.areas || 'Any area'} · {size(b)}</small><span>{budget(b)}</span>{!!b.match_count && <small className="fits">{b.match_count} strong match{b.match_count === 1 ? '' : 'es'}</small>}</Link>} />
            : <div className="card">{list.length ? <table className="data stack">
              <thead><tr><th>Buyer</th><th>Budget</th><th>Size</th><th>Looking for</th><th>Areas</th><th>Stage</th><th>Strong matches</th><th><span className="sr-only">WhatsApp</span></th></tr></thead>
              <tbody className="stagger">{list.map((b, i) => (
                <tr key={b.id} style={v({ '--i': i })} onPointerEnter={() => { warm(`/api/buyers/${b.id}/matches`); router.prefetch(`/admin/buyers/${b.id}`, { kind: 'full' }); }} onClick={(e) => { if (!(e.target as HTMLElement).closest('a, select')) router.push(`/admin/buyers/${b.id}`); }}>
                  <td><Link className="cell-main" href={`/admin/buyers/${b.id}`}>{b.name}</Link><div className="cell-sub"><TelLinks phone={b.phone} /></div></td>
                  <td data-label="Budget" className="nowrap">{budget(b)}</td><td data-label="Size" className="nowrap">{size(b)}</td><td data-label="Looking for">{b.property_types || 'Any'}</td><td data-label="Areas">{b.areas || 'Any'}</td>
                  <td data-label="Stage"><select className={`status-select st-${stageOf(b).toLowerCase()}`} aria-label={`Stage of ${b.name}`} value={stageOf(b)} onChange={(e) => move(b, e.target.value)}>{STAGES.map((s) => <option key={s}>{s}</option>)}</select></td>
                  <td data-label="Strong matches">{b.match_count != null ? <b style={{ color: 'var(--green)' }}>{b.match_count}</b> : 0}</td>
                  <td>{waLink(b.phone) && <a className="icon-btn wa" href={waLink(b.phone)!} target="_blank" rel="noopener" aria-label={`WhatsApp ${b.name}`}><Icon name="wa" size={19} /></a>}</td>
                </tr>))}</tbody></table>
              : <Empty title={buyers.length ? 'No buyers match' : 'No buyers yet'}>{buyers.length ? 'Try another search or stage.' : 'Add people who call looking for land, or convert website inquiries.'}</Empty>}</div>}
        </>}
      </div>
      <BuyerForm open={open} onClose={() => setOpen(false)} />
    </>
  );
}
