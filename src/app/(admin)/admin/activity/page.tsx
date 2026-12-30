'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ago } from '@/lib/util';
import type { Activity, TeamMember } from '@/lib/types';
import { Topbar } from '@/components/admin/Shell';
import { useApi } from '@/components/staff/Staff';
import { Empty, Skeleton, v } from '@/components/staff/bits';

export default function ActivityPage() {
  const router = useRouter();
  const [who, setWho] = useState('');
  const { data: rows, error } = useApi<Activity[]>(who ? `/api/activity?who=${who}` : '/api/activity');
  const { data: team } = useApi<TeamMember[]>('/api/users');
  return (
    <>
      <Topbar title="Activity log" note="Who changed what, newest first." />
      <div className="content">
        <div className="toolbar"><select className="input" style={{ width: 'auto' }} aria-label="Person" value={who} onChange={(e) => setWho(e.target.value)}><option value="">Everyone</option>{[...(team || [])].sort((a, b) => a.name.localeCompare(b.name)).map((u) => <option key={u.id} value={u.id}>{u.name}{u.active ? '' : ' (turned off)'}</option>)}<option value="system">System</option></select></div>
        {error ? <Empty card title="Could not load this page">{error}</Empty> : !rows ? <Skeleton /> : !rows.length ? <Empty card title="Nothing here yet">No changes are saved for this choice.</Empty> : (<div className="card"><div className="table-wrap"><table className="data stack">
            <thead><tr><th>When</th><th>Who</th><th>What</th><th>Land</th><th>Details</th></tr></thead>
            <tbody className="stagger">{rows.map((a, i) => (
              <tr key={a.id} style={v({ '--i': i, cursor: a.land_id ? 'pointer' : 'default' })} onClick={() => a.land_id && router.push(`/admin/lands/${a.land_id}`)}>
                <td className="nowrap small">{ago(a.created_at)}</td><td data-label="Who">{a.user_name || 'System'}</td><td data-label="What"><b>{a.action}</b></td>
                <td data-label="Land">{a.land_code ? <span className="code">{a.land_code}</span> : ''}</td><td data-label="Details" className="small" style={{ maxWidth: 480 }}>{a.details === a.land_code ? '' : (a.details || '').replace(/—/g, 'empty')}</td>
              </tr>))}</tbody>
          </table></div></div>
        )}
      </div>
    </>
  );
}
