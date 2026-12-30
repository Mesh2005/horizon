'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ago } from '@/lib/util';
import type { Activity } from '@/lib/types';
import { Topbar } from '@/components/admin/Shell';
import { useApi } from '@/components/staff/Staff';
import { Empty, Skeleton, v } from '@/components/staff/bits';

export default function ActivityPage() {
  const { data: all, error } = useApi<Activity[]>('/api/activity');
  const router = useRouter();
  const [who, setWho] = useState('');
  const people = [...new Set((all || []).map((a) => a.user_name || 'System'))].sort(), rows = all && all.filter((a) => !who || (a.user_name || 'System') === who);
  return (
    <>
      <Topbar title="Activity log" note="Who changed what, newest first." />
      <div className="content">
        {error ? <Empty card title="Could not load this page">{error}</Empty> : !rows ? <Skeleton /> : (
          <><div className="toolbar"><select className="input" style={{ width: 'auto' }} aria-label="Person" value={who} onChange={(e) => setWho(e.target.value)}><option value="">Everyone</option>{people.map((p) => <option key={p}>{p}</option>)}</select></div>
          <div className="card"><div className="table-wrap"><table className="data stack">
            <thead><tr><th>When</th><th>Who</th><th>What</th><th>Land</th><th>Details</th></tr></thead>
            <tbody className="stagger">{rows.map((a, i) => (
              <tr key={a.id} style={v({ '--i': i, cursor: a.land_id ? 'pointer' : 'default' })} onClick={() => a.land_id && router.push(`/admin/lands/${a.land_id}`)}>
                <td className="nowrap small">{ago(a.created_at)}</td><td data-label="Who">{a.user_name || 'System'}</td><td data-label="What"><b>{a.action}</b></td>
                <td data-label="Land">{a.land_code ? <span className="code">{a.land_code}</span> : ''}</td><td data-label="Details" className="small" style={{ maxWidth: 480 }}>{a.details === a.land_code ? '' : (a.details || '').replace(/—/g, 'empty')}</td>
              </tr>))}</tbody>
          </table></div></div></>
        )}
      </div>
    </>
  );
}
