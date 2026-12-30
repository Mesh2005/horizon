'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/client/api';
import { ago } from '@/lib/util';
import type { BinItem } from '@/lib/types';
import { Topbar } from '@/components/admin/Shell';
import { useFeedback } from '@/components/staff/Feedback';
import { useApi, useStaff } from '@/components/staff/Staff';
import { Empty, Skeleton, v } from '@/components/staff/bits';

const KIND = { land: 'Land', buyer: 'Buyer', sale: 'Sale' };
const left = (until: number) => { const d = Math.max(1, Math.ceil((until - Date.now()) / 86400_000)); return `${d} day${d === 1 ? '' : 's'}`; };

export default function BinPage() {
  const { me, refresh } = useStaff(), { toast, confirm } = useFeedback(), router = useRouter();
  const { data, error } = useApi<BinItem[]>('/api/bin');
  const [busy, setBusy] = useState('');
  const back = async (b: BinItem) => {
    setBusy(b.id);
    try { const r = await api<{ kind: BinItem['kind']; id: number }>(`/api/bin/${b.id}`, { method: 'POST' }); toast(`${b.label} is back`); refresh(); router.push(r.kind === 'buyer' ? `/admin/buyers/${r.id}` : `/admin/lands/${r.id}${r.kind === 'sale' ? '?tab=sale' : ''}`); }
    catch (e) { toast((e as Error).message, 'err'); }
    setBusy('');
  };
  const gone = async (b: BinItem) => {
    if (!(await confirm(`Delete ${b.label} for good?`, 'It cannot be brought back after this.', 'Delete for good', true))) return;
    try { await api(`/api/bin/${b.id}`, { method: 'DELETE' }); toast('Deleted for good'); refresh(); } catch (e) { toast((e as Error).message, 'err'); }
  };
  return <>
    <Topbar title="Recycle bin" note="Deleted lands, buyers and sales stay here for 30 days." />
    <div className="content">{error ? <Empty card title="Could not load this page">{error}</Empty> : !data ? <Skeleton /> : !data.length ? <Empty card title="The bin is empty">When someone deletes a land, buyer or sale, you can bring it back from here.</Empty> : (
      <div className="card"><div className="table-wrap"><table className="data stack"><thead><tr><th>What</th><th>Name</th><th>Deleted</th><th>Kept for</th><th /></tr></thead>
        <tbody className="stagger">{data.map((b, i) => <tr key={b.id} style={v({ '--i': i, cursor: 'default' })}>
          <td><span className="pill plain">{KIND[b.kind]}</span></td><td data-label="Name"><div className="cell-main">{b.label}</div><div className="cell-sub">{b.note}</div></td>
          <td data-label="Deleted">{ago(new Date(b.at).toISOString().slice(0, 19).replace('T', ' '))} by {b.by}</td><td data-label="Kept for">{left(b.until)} more</td>
          <td><div className="chips" style={{ justifyContent: 'flex-end' }}><button className="btn btn-primary btn-sm" disabled={!!busy} onClick={() => back(b)}>{busy === b.id ? 'Restoring…' : 'Restore'}</button>{me.super && <button className="btn btn-ghost btn-sm" onClick={() => gone(b)}>Delete for good</button>}</div></td></tr>)}</tbody></table></div></div>)}
    </div></>;
}
