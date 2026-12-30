'use client';
import { useState, type FormEvent } from 'react';
import { api, compressImage, isPhoto, upload } from '@/lib/client/api';
import { Topbar } from '@/components/admin/Shell';
import PhoneAlerts from '@/components/admin/PhoneAlerts';
import { ThemePick } from '@/components/staff/ThemePick';
import Avatar from '@/components/staff/Avatar';
import Icon from '@/components/staff/Icon';
import { useFeedback } from '@/components/staff/Feedback';
import { useStaff } from '@/components/staff/Staff';

export default function ProfilePage() {
  const { me, refreshMe } = useStaff();
  const { toast } = useFeedback();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [name, setName] = useState(me.username);

  const pick = async (f: File | undefined) => {
    if (!f) return;
    if (!isPhoto(f)) { toast('Choose a picture (JPG or PNG)', 'err'); return; }
    setBusy(true);
    try { const form = new FormData(); form.append('file', await compressImage(f, 900)); await upload('/api/me/picture', form); await refreshMe(); toast('Picture saved'); }
    catch (e) { toast((e as Error).message, 'err'); }
    setBusy(false);
  };
  const remove = async () => { try { await api('/api/me/picture', { method: 'DELETE' }); await refreshMe(); toast('Picture removed'); } catch (e) { toast((e as Error).message, 'err'); } };
  const save = async (e: FormEvent) => {
    e.preventDefault(); setError('');
    try { await api('/api/me', { method: 'PUT', body: { username: name.trim() } }); await refreshMe(); toast('Username changed. Use it the next time you log in.'); } catch (err) { setError((err as Error).message); }
  };
  return (
    <>
      <Topbar title="My profile" note="Your picture, username, phone alerts and colours." />
      <div className="content narrow" style={{ display: 'grid', gap: 18, alignContent: 'start' }}>
        <section className="card card-pad profile"><Avatar name={me.name} src={me.picture} size={104} />
          <div><h2>{me.name}</h2><p className="muted">{me.super ? 'Super admin' : me.role === 'admin' ? 'Admin' : 'Office'}</p>
            <div className="chips"><label className="btn btn-primary btn-sm" aria-disabled={busy}><Icon name="camera" size={15} />{busy ? 'Saving…' : me.picture ? 'Change picture' : 'Add a picture'}<input type="file" accept="image/*" hidden disabled={busy} onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} /></label>
              {me.picture && <button className="btn btn-line btn-sm" onClick={remove}>Remove</button>}</div></div></section>
        <form className="card card-pad" onSubmit={save}><h3>Username</h3>
          <div className="field" style={{ maxWidth: 380 }}><label htmlFor="p-user">You log in with this name</label><input id="p-user" value={name} onChange={(e) => setName(e.target.value)} autoCapitalize="none" autoComplete="username" spellCheck={false} /><span className="hint">3 or more letters or numbers, no spaces</span></div>
          <div className="err-msg" role="alert">{error}</div><button className="btn btn-primary" disabled={!name.trim() || name.trim() === me.username}>Save username</button></form>
        <PhoneAlerts />
        <ThemePick />
        {me.super ? <Password /> : <section className="card card-pad"><h3>Password</h3><p style={{ margin: 0 }}>Only the super admin can change passwords, names and roles. Ask them if you need a new password.</p></section>}
      </div>
    </>
  );
}

function Password() {
  const { toast } = useFeedback();
  const [error, setError] = useState('');
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setError(''); const f = e.currentTarget;
    try { await api('/api/me/password', { method: 'POST', body: Object.fromEntries(new FormData(f)) }); toast('Password changed'); f.reset(); } catch (err) { setError((err as Error).message); }
  };
  return <form className="card card-pad" onSubmit={submit}><h3>My password</h3><p className="small muted" style={{ marginTop: -4 }}>You change the passwords of the others on the Team page.</p>
    <div className="grid-2"><div className="field"><label htmlFor="p-old">Current password</label><input id="p-old" type="password" name="current" autoComplete="current-password" required /></div>
      <div className="field"><label htmlFor="p-new">New password</label><input id="p-new" type="password" name="password" autoComplete="new-password" required minLength={8} /><span className="hint">At least 8 characters</span></div></div>
    <div className="err-msg" role="alert">{error}</div><button className="btn btn-primary">Change password</button></form>;
}
