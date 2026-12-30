'use client';
// Team page, only for the super admin: who is logged in now, and usernames that are locked after wrong passwords.
import { api } from '@/lib/client/api';
import { ago } from '@/lib/util';
import type { LoginRow } from '@/lib/types';
import { useFeedback } from '@/components/staff/Feedback';
import { useApi, useStaff } from '@/components/staff/Staff';

const when = (t: number | null) => (t ? ago(new Date(t).toISOString().slice(0, 19).replace('T', ' ')) : 'Not known');
export default function Logins() {
  const { refresh } = useStaff(), { toast, confirm } = useFeedback();
  const { data } = useApi<{ logins: LoginRow[]; locked: { name: string; username: string }[] }>('/api/sessions');
  if (!data) return null;
  const act = async (fn: () => Promise<unknown>, say: string) => { try { await fn(); toast(say); refresh(); } catch (e) { toast((e as Error).message, 'err'); refresh(); } };
  const out = async (l: LoginRow) => { if (await confirm(`Log out ${l.name}?`, `${l.device} has to log in again, and its phone alerts stop. If this device is lost, also set a new password.`, 'Log out')) act(() => api(`/api/sessions/${l.id}`, { method: 'DELETE' }), 'Logged out. It can take 20 seconds.'); };
  return <>
    {data.locked.map((u) => <div key={u.username} className="card lock-note"><span><b>{u.name} is locked</b> after 5 wrong passwords. The login opens again by itself in 15 minutes at most.</span><button className="btn btn-line btn-sm" onClick={() => act(() => api('/api/sessions', { method: 'POST', body: { username: u.username } }), `${u.name} can log in again`)}>Unlock now</button></div>)}
    <div className="card" style={{ marginTop: 20 }}><div className="card-pad" style={{ paddingBottom: 8 }}><h3 style={{ margin: 0 }}>Logged in devices</h3></div>
      <div className="table-wrap"><table className="data stack"><thead><tr><th>Name</th><th>Device</th><th>Logged in</th><th>Last used</th><th /></tr></thead>
        <tbody>{data.logins.map((l) => <tr key={l.id} style={{ cursor: 'default' }}><td><span className="cell-main">{l.name}</span></td><td data-label="Device">{l.device}</td><td data-label="Logged in">{when(l.at)}</td><td data-label="Last used">{l.here ? 'Now' : when(l.seen)}</td>
          <td>{l.here ? <span className="pill ok">This device</span> : <button className="btn btn-line btn-sm" onClick={() => out(l)}>Log out</button>}</td></tr>)}</tbody></table></div></div>
  </>;
}
