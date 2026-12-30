'use client';
import { useState, type FormEvent } from 'react';
import { api, upload } from '@/lib/client/api';
import { fmtDate, todayLK } from '@/lib/util';
import type { DayBackup, ListName, Lists, Settings } from '@/lib/types';
import { Topbar } from '@/components/admin/Shell';
import Icon from '@/components/staff/Icon';
import { useFeedback } from '@/components/staff/Feedback';
import { useApi, useStaff } from '@/components/staff/Staff';
import { Empty, Skeleton } from '@/components/staff/bits';

const LISTS: [ListName, string][] = [['status', 'Lead statuses'], ['road', 'Roads'], ['property_type', 'Property types'], ['deed_type', 'Deed types'], ['selling_point', 'Selling points']];
interface ImportResult { added: number; updated: number; skipped: number; errors: string[] }

export default function SettingsPage() {
  const { data: s, error } = useApi<Settings & { google_maps_key: string }>('/api/settings', true);
  const { me, lists, setLists, refresh } = useStaff();
  const { toast, confirm } = useFeedback();
  const [imp, setImp] = useState<{ ok?: ImportResult; err?: string } | null>(null);

  const saveSettings = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    await api('/api/settings', { method: 'PUT', body: Object.fromEntries(new FormData(e.currentTarget)) });
    toast('Website details saved');
  };
  const saveMapKey = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const key = String(new FormData(e.currentTarget).get('google_maps_key') || '').trim();
    try { await api('/api/settings', { method: 'PUT', body: { google_maps_key: key } }); toast(key ? 'Google Maps is on' : 'The free map is on'); }
    catch (err) { toast((err as Error).message, 'err'); }
  };
  const doImport = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try { const r = await upload<ImportResult>('/api/import', new FormData(e.currentTarget)); setImp({ ok: r }); toast('Import finished'); refresh(); }
    catch (err) { setImp({ err: (err as Error).message }); }
  };
  const addValue = async (e: FormEvent<HTMLFormElement>, name: ListName) => {
    e.preventDefault();
    const input = e.currentTarget.elements.namedItem('v') as HTMLInputElement;
    const value = input.value.trim(); if (!value) return;
    setLists((await api<{ lists: Lists }>('/api/lists', { method: 'POST', body: { list_name: name, value } })).lists);
    input.value = '';
  };
  const removeValue = async (id: number) => {
    if (!(await confirm('Remove from list?', 'Lands that already use this value keep it.', 'Remove'))) return;
    setLists((await api<{ lists: Lists }>(`/api/lists/${id}`, { method: 'DELETE' })).lists);
  };

  return (
    <>
      <Topbar title="Settings" note="Website details, map, dropdown lists, import and backup." />
      <div className="content">
        {error ? <Empty card title="Could not load this page">{error}</Empty> : !s ? <Skeleton /> : (
          <div className="two-col">
            <div style={{ display: 'grid', gap: 20 }}>
              <form className="card card-pad" onSubmit={saveSettings}><h3>Website contact details</h3>
                <p className="small muted" style={{ marginTop: -8 }}>Shown on the public website. Empty fields are hidden.</p>
                <div className="grid-2">
                  <div className="field"><label>Company name</label><input name="company_name" defaultValue={s.company_name} /></div>
                  <div className="field"><label>Tagline</label><input name="tagline" defaultValue={s.tagline} /></div>
                  <div className="field"><label>Phone</label><input name="phone" defaultValue={s.phone} placeholder="077 123 4567" /><span className="hint">Several? Separate with /</span></div>
                  <div className="field"><label>WhatsApp number</label><input name="whatsapp" defaultValue={s.whatsapp} placeholder="077 123 4567" /><span className="hint">One number only</span></div>
                  <div className="field"><label>Email</label><input name="email" defaultValue={s.email} /></div>
                  <div className="field"><label>Facebook page link</label><input name="facebook" defaultValue={s.facebook} placeholder="https://facebook.com/…" /></div>
                  <div className="field span-all"><label>Office address</label><input name="address" defaultValue={s.address} /></div>
                </div>
                <button className="btn btn-primary" style={{ marginTop: 14 }}>Save details</button>
              </form>
              <form className="card card-pad" onSubmit={saveMapKey}><h3>Google Maps</h3>
                <p className="small muted" style={{ marginTop: -8 }}>The dashboard uses a free map. To show Google Maps with satellite view, add your own key:</p>
                <ol className="small" style={{ paddingLeft: 18, color: 'var(--ink-2)' }}>
                  <li>Open <a href="https://console.cloud.google.com/google/maps-apis" target="_blank" rel="noopener">Google Maps Platform</a>, sign in and set up billing.</li>
                  <li>Turn on <b>Maps JavaScript API</b> and create an API key.</li>
                  <li>Limit the key to that API, and to this website address: <b>{typeof location === 'undefined' ? '' : location.origin}/*</b></li>
                  <li>Paste the key here and save.</li></ol>
                <div className="field"><label htmlFor="g-key">Google Maps key</label><input id="g-key" name="google_maps_key" defaultValue={s.google_maps_key} autoComplete="off" spellCheck={false} placeholder="Leave empty to use the free map" /></div>
                <button className="btn btn-primary" style={{ marginTop: 14 }}>Save map key</button>
              </form>
              <div className="card card-pad"><h3>Import from Google Sheet</h3>
                <ol className="small" style={{ paddingLeft: 18, color: 'var(--ink-2)' }}>
                  <li>Open <b>Horizon Land Inventory</b> in Google Sheets and select the <b>Lands</b> tab.</li>
                  <li>Click <b>File → Download → Comma-separated values (.csv)</b>.</li>
                  <li>Choose that file below. Lands with an existing Land ID are skipped unless you tick &quot;update&quot;.</li></ol>
                <form onSubmit={doImport} style={{ display: 'grid', gap: 12 }}>
                  <input type="file" name="file" accept=".csv,text/csv" className="input" required />
                  <label className="switch"><input type="checkbox" name="update_existing" value="1" /><span className="track" />Update lands that already exist (same Land ID)</label>
                  <button className="btn btn-primary" style={{ justifySelf: 'start' }}><Icon name="sheet" size={16} />Import</button>
                  <div className="small">
                    {imp?.ok && <><b style={{ color: 'var(--green)' }}>Done:</b> {imp.ok.added} added, {imp.ok.updated} updated, {imp.ok.skipped} skipped.
                      {imp.ok.errors.map((e) => <div key={e} style={{ color: 'var(--red)' }}>{e}</div>)}</>}
                    {imp?.err && <span style={{ color: 'var(--red)' }}>{imp.err}</span>}
                  </div>
                </form>
              </div>
            </div>
            <div style={{ display: 'grid', gap: 20, alignContent: 'start' }}>{me.super && <Backup />}
            <div className="card card-pad"><h3>Dropdown lists</h3>
              <p className="small muted" style={{ marginTop: -8 }}>Same as the &quot;Lists&quot; tab in your sheet. Add new values any time.</p>
              {LISTS.map(([k, t]) => (
                <div key={k} style={{ marginBottom: 18 }}><div className="label" style={{ marginBottom: 6 }}>{t}</div>
                  <div className="chips">
                    {(lists[k] || []).map((x) => (
                      <span key={x.id} className="chip" style={{ cursor: 'default' }}>{x.value}
                        {me.role === 'admin' && k !== 'status' && <button type="button" onClick={() => removeValue(x.id)} style={{ border: 0, background: 'none', cursor: 'pointer', color: 'var(--muted)', padding: '0 0 0 4px' }}>✕</button>}
                      </span>))}
                    <form onSubmit={(e) => addValue(e, k)} style={{ display: 'inline-flex', gap: 4 }}>
                      <input className="input" name="v" placeholder="+ Add" style={{ width: 130, padding: '5px 10px', borderRadius: 99 }} /></form>
                  </div></div>))}
            </div></div>
          </div>
        )}
      </div>
    </>
  );
}

/** The whole system in one Excel file. Only the super admin sees this, because the owners are in it. */
function Backup() {
  const { toast } = useFeedback();
  const [busy, setBusy] = useState(false);
  const { data: days } = useApi<DayBackup[]>('/api/backup');
  const get = async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/backup', { method: 'POST', headers: { 'X-Requested-With': 'horizon' } });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'The backup could not be made. Please try again.');
      const a = document.createElement('a'), url = URL.createObjectURL(await res.blob());
      a.href = url; a.download = `horizon-backup-${todayLK()}.xlsx`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000);
      toast('Backup downloaded');
    } catch (e) { toast((e as Error).message, 'err'); }
    setBusy(false);
  };
  return <div className="card card-pad"><h3>Backup now</h3>
    <p className="small muted" style={{ marginTop: -8 }}>One Excel file with all lands, owners, buyers, inquiries, offers, sales, payments, visits, follow-ups and the history. Keep it in a safe place, because owner phone numbers are in it. Photos and documents are listed by name, but the pictures themselves are not in the file. Passwords are never in it.</p>
    <button className="btn btn-primary" disabled={busy} onClick={get}><Icon name="download" size={16} />{busy ? 'Making the file…' : 'Download backup'}</button>
    <h3 style={{ margin: '24px 0 4px' }}>Automatic backups</h3>
    <p className="small muted">Horizon makes the same file by itself every morning and keeps the last 30. They are stored online beside your photos, so also download one to your computer from time to time.</p>
    {days?.length ? <ul className="backups">{days.map((d) => <li key={d.day}><span><b>{fmtDate(d.day)}</b><small>{Math.max(1, Math.round(d.size / 1024)).toLocaleString('en-US')} KB</small></span><a className="btn btn-line btn-sm" href={`/api/backup/${d.day}`} download>Download</a></li>)}</ul> : days && <p className="small">The first one is made tomorrow morning.</p>}</div>;
}
