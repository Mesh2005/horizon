'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { money } from '@/lib/util';
import type { Buyer } from '@/lib/types';
import { Topbar } from '@/components/admin/Shell';
import BuyerForm from '@/components/admin/BuyerForm';
import Icon from '@/components/staff/Icon';
import { warm } from '@/lib/client/api';
import { useApi } from '@/components/staff/Staff';
import { Empty, Skeleton, TelLinks, v } from '@/components/staff/bits';

export default function BuyersPage() {
  const { data: buyers, error } = useApi<Buyer[]>('/api/buyers');
  const [open, setOpen] = useState(false);
  const router = useRouter();
  return (
    <>
      <Topbar title="Buyers"><button className="btn btn-primary" onClick={() => setOpen(true)}><Icon name="plus" />Add buyer</button></Topbar>
      <div className="content">
        {error ? <Empty card title="Could not load this page">{error}</Empty> : !buyers ? <Skeleton /> : <>
          <p className="muted" style={{ margin: '0 0 14px' }}>People looking for land. Each buyer is matched against every land automatically — the best fits are scored and explained.</p>
          <div className="card"><div className="table-wrap"><table className="data">
            <thead><tr><th>Buyer</th><th>Budget</th><th>Size</th><th>Looking for</th><th>Areas</th><th>Status</th><th>Strong matches</th></tr></thead>
            <tbody className="stagger">
              {buyers.length ? buyers.map((b, i) => (
                <tr key={b.id} style={v({ '--i': i })} onPointerEnter={() => { warm(`/api/buyers/${b.id}/matches`); router.prefetch(`/admin/buyers/${b.id}`, { kind: 'full' }); }} onClick={(e) => { if (!(e.target as HTMLElement).closest('a')) router.push(`/admin/buyers/${b.id}`); }}>
                  <td><div className="cell-main">{b.name}</div><div className="cell-sub"><TelLinks phone={b.phone} /></div></td>
                  <td className="nowrap">{b.budget_min ? money(b.budget_min) + ' – ' : 'Up to '}{money(b.budget_max)}</td>
                  <td className="nowrap">{b.perches_min || b.perches_max ? `${b.perches_min || 0} – ${b.perches_max || '∞'} P` : '—'}</td>
                  <td>{b.property_types || 'Any'}</td><td>{b.areas || 'Any'}</td>
                  <td><span className={`pill${b.status === 'Active' ? ' ok' : ''}`}>{b.status}</span></td>
                  <td>{b.match_count != null ? <><b style={{ color: 'var(--green)' }}>{b.match_count}</b> <span className="small muted">≥70%</span></> : '—'}</td>
                </tr>
              )) : <tr><td colSpan={7}><Empty title="No buyers yet">Add people who call looking for land, or convert website inquiries.</Empty></td></tr>}
            </tbody></table></div></div>
        </>}
      </div>
      <BuyerForm open={open} onClose={() => setOpen(false)} />
    </>
  );
}
