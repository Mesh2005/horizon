'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { api } from '@/lib/client/api';
import type { TeamMember } from '@/lib/types';
import { Topbar } from '@/components/admin/Shell';
import Avatar from '@/components/staff/Avatar';
import Icon from '@/components/staff/Icon';
import Modal, { ModalHead } from '@/components/staff/Modal';
import { useFeedback } from '@/components/staff/Feedback';
import { useApi, useStaff } from '@/components/staff/Staff';
import { Empty, Skeleton, v } from '@/components/staff/bits';

const ROLE: Record<string, string> = { super: 'Super admin: everything, with land owners', admin: 'Admin: everything except land owners, team accounts and passwords', office: 'Office: leads, lands and buyers', field: 'Field: visits and photos only', partner: 'Partner: only looks at checked, available lands' };

const roleOf = (u: TeamMember) => (u.is_super ? 'super' : u.role);

export default function TeamPage() {
  const { me } = useStaff();
  const { data: users, error } = useApi<TeamMember[]>('/api/users');
  const [edit, setEdit] = useState<{ open: boolean; user?: TeamMember }>({ open: false });
  const [origin, setOrigin] = useState('');
  useEffect(() => setOrigin(location.origin), []);
  return (
    <>
      <Topbar title="Team" note="Who can log in, and what each person may do.">{me.super && <button className="btn btn-primary" onClick={() => setEdit({ open: true })}><Icon name="plus" />Add team member</button>}</Topbar>
      <div className="content">
        {error ? <Empty card title="Could not load this page">{error}</Empty> : !users ? <Skeleton /> : <>
          <div className="card"><div className="table-wrap"><table className="data stack">
            <thead><tr><th>Name</th><th>Username</th><th>Role</th><th>Lands added</th><th>Visits</th><th>Status</th><th /></tr></thead>
            <tbody className="stagger">{users.map((u, i) => (
              <tr key={u.id} style={v({ '--i': i, cursor: 'default' })}>
                <td><div style={{ display: 'flex', gap: 10, alignItems: 'center' }}><Avatar name={u.name} src={u.picture} size={36} />
                  <div><div className="cell-main">{u.name}</div><div className="cell-sub">{u.phone || ''}</div></div></div></td>
                <td data-label="Username">{u.username}</td><td data-label="Role">{ROLE[roleOf(u)]}</td><td data-label="Lands added">{u.lands_added}</td><td data-label="Visits">{u.visits}</td>
                <td data-label="Status"><span className={`pill${u.active ? ' ok' : ''}`}>{u.active ? 'Active' : 'Turned off'}</span></td>
                <td>{me.super && <button className="btn btn-line btn-sm" onClick={() => setEdit({ open: true, user: u })}>Edit</button>}</td>
              </tr>))}</tbody></table></div></div>
          <p className="small muted">Field staff open <b>{origin}/field</b> on their phones. Partners open <b>{origin}/partner</b> and see a land once its status is past New lead and Called. Every change is recorded with the person&apos;s name in the activity log.</p>
        </>}
      </div>
      <Modal open={edit.open} onClose={() => setEdit({ open: false })}>
        {edit.open && <UserForm user={edit.user} onClose={() => setEdit({ open: false })} />}
      </Modal>
    </>
  );
}

function UserForm({ user: u, onClose }: { user?: TeamMember; onClose: () => void }) {
  const { me, refresh } = useStaff();
  const { toast } = useFeedback();
  const [pw, setPw] = useState('');
  const [error, setError] = useState('');
  const gen = () => setPw(Array.from(crypto.getRandomValues(new Uint8Array(10)), (x) => 'abcdefghjkmnpqrstuvwxyz23456789'[x % 31]).join(''));
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const body: Record<string, unknown> = Object.fromEntries(fd);
    if (u) body.active = fd.get('active') === 'on';
    try { await api(u ? `/api/users/${u.id}` : '/api/users', { method: u ? 'PUT' : 'POST', body }); toast('Saved'); refresh(); onClose(); }
    catch (err) { setError((err as Error).message); }
  };
  return (
    <form onSubmit={submit}>
      <ModalHead title={u ? `Edit ${u.name}` : 'Add team member'} onClose={onClose} />
      <div className="modal-body"><div className="grid-2">
        <div className="field"><label>Full name</label><input name="name" defaultValue={u?.name} required autoFocus /></div>
        <div className="field"><label>Phone</label><input name="phone" defaultValue={u?.phone || ''} /></div>
        <div className="field"><label>Username</label><input name="username" defaultValue={u?.username} disabled={!!u} required={!u} autoCapitalize="none" /></div>
        <div className="field"><label>Role</label><select name="role" defaultValue={u ? roleOf(u) : 'field'} disabled={!me.super}>{Object.entries(ROLE).filter(([k]) => me.super || k !== 'super').map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>{!me.super && <span className="hint">Only the super admin can change roles</span>}</div>
        <div className="field span-all"><label>{u ? 'New password (leave empty to keep)' : 'Password'}</label>
          <div style={{ display: 'flex', gap: 8 }}><input name="password" value={pw} onChange={(e) => setPw(e.target.value)} required={!u} autoComplete="new-password" />
            <button type="button" className="btn btn-line" onClick={gen}>Generate</button></div>
          <span className="hint">At least 8 characters. Share it with the person privately.</span></div>
        {u && <label className="switch span-all"><input type="checkbox" name="active" defaultChecked={!!u.active} /><span className="track" />Account active (turn off when someone leaves)</label>}
      </div><div className="err-msg">{error}</div></div>
      <div className="modal-foot"><button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-primary" type="submit">Save</button></div>
    </form>
  );
}
