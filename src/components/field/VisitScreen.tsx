'use client';
import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { flushSync } from 'react-dom';
import { compressImage, isPhoto, withTransition } from '@/lib/client/api';
import { putAside, sendOne, type Waiting } from '@/lib/client/outbox';
import { titleCase, today } from '@/lib/util';
import type { LandDetail, LandRow } from '@/lib/types';
import Icon from '@/components/staff/Icon';
import { useFeedback } from '@/components/staff/Feedback';
import { useApi, useStaff } from '@/components/staff/Staff';
import { FieldError, FieldSkeleton } from '@/components/field/FieldShell';

interface Shot { id: number; file: File; kind: 'property' | 'deed'; url: string; progress: number; done: boolean }

export default function VisitScreen({ id }: { id: string }) {
  const { data: full, error } = useApi<LandDetail>(`/api/lands/${id}`);
  const { data: lands } = useApi<LandRow[]>('/api/lands');
  const l = full ?? (error ? lands?.find((x) => String(x.id) === id) ?? null : null); // without internet the list is enough to log a visit
  const { toast } = useFeedback();
  const { me, refresh } = useStaff();
  const [shots, setShots] = useState<Shot[]>([]);
  const [coords, setCoords] = useState<{ lat: number; lng: number; acc: number } | null>(null);
  const [gps, setGps] = useState('');
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [done, setDone] = useState<'' | 'sent' | 'waiting'>('');
  const key = useRef(crypto.randomUUID()); // the same for a second try, so the office never gets this visit twice
  const seq = useRef(0);

  // Closing the page by accident would lose photos that are not sent yet
  const unsent = !done && shots.some((s) => !s.done);
  useEffect(() => {
    if (!unsent) return;
    const stay = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener('beforeunload', stay);
    return () => removeEventListener('beforeunload', stay);
  }, [unsent]);

  if (error && !l) return <FieldError msg={error} />;
  if (!l) return <FieldSkeleton />;

  const add = (files: FileList | null, kind: Shot['kind']) => {
    const imgs = [...(files || [])].filter(isPhoto);
    if (files && imgs.length < files.length) toast('Only photos can be added here', 'err');
    setShots((s) => [...s, ...imgs.map((file) => ({ id: ++seq.current, file, kind, url: URL.createObjectURL(file), progress: 0, done: false }))]);
    navigator.vibrate?.(15);
  };
  const remove = (sid: number) => setShots((s) => s.filter((x) => { if (x.id === sid) URL.revokeObjectURL(x.url); return x.id !== sid; }));
  const locate = () => {
    if (!navigator.geolocation) { toast('This phone cannot share location', 'err'); return; }
    setGps('Finding location…');
    navigator.geolocation.getCurrentPosition(
      (pos) => { setCoords({ lat: +pos.coords.latitude.toFixed(6), lng: +pos.coords.longitude.toFixed(6), acc: Math.round(pos.coords.accuracy) }); setGps(''); },
      (e) => setGps(e.code === 1 ? 'Allow location for this page in your phone settings, then try again.' : 'No GPS signal. Try again under the open sky.'),
      { enableHighAccuracy: true, timeout: 15000 });
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const notes = String(fd.get('notes') || '');
    if (!shots.length && !notes.trim()) { setErr('Add some photos or a note first.'); return; }
    setErr('');
    setBusy('Saving on this phone…');
    const v: Waiting = { key: key.current, user: me.id, land_id: l.id, land_code: l.land_code, place: titleCase(l.town || l.location || ''), visit_date: String(fd.get('visit_date') || today()), notes, lat: coords?.lat, lng: coords?.lng, accuracy: coords?.acc, at: Date.now(), shots: [] };
    // First everything is kept on the phone, then it is sent. Whatever happens in between, nothing is lost.
    for (const s of shots) v.shots.push({ key: crypto.randomUUID(), kind: s.kind, file: await compressImage(s.file, s.kind === 'deed' ? 2600 : 1800, s.kind === 'deed' ? 0.88 : 0.82) });
    let safe = true;
    try { await putAside(v); } catch { safe = false; }
    try {
      const sent = await sendOne(v, (n, p) => { setBusy(n < 0 ? 'Sending visit…' : `Sending photo ${n + 1} of ${shots.length}…`); if (n >= 0) setShots((all) => all.map((x, i) => (i === n ? { ...x, progress: p, done: p === 1 } : x))); });
      if (sent) refresh();
      navigator.vibrate?.([20, 40, 20]);
      withTransition(() => flushSync(() => setDone(sent ? 'sent' : 'waiting')));
    } catch (ex) {
      if (safe) withTransition(() => flushSync(() => setDone('waiting')));
      else setErr(`${(ex as Error).message} This phone has no room to keep the visit. Leave this page open and tap the button again when you have signal.`);
    }
    setBusy('');
  };

  if (done) {
    const n = shots.length, sent = done === 'sent';
    return (
      <div className="done-screen"><div>
        <div className={`big${sent ? '' : ' wait'}`}><svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5 9-10" /></svg></div>
        <h2 style={{ margin: '0 0 6px' }}>{sent ? 'Visit saved!' : 'Saved on this phone'}</h2>
        <p className="muted" style={{ margin: '0 0 24px' }}>{sent ? `${n} photo${n === 1 ? '' : 's'} sent to the office for ${l.land_code}.` : 'It is not at the office yet. It sends itself when you have signal and this app is open. You can log more visits now.'}</p>
        <div style={{ display: 'grid', gap: 10 }}><Link className="btn btn-primary btn-lg" href="/field">Back to lands</Link><Link className="btn btn-line btn-lg" href={`/field/land?id=${l.id}`}>View this land</Link></div>
      </div></div>
    );
  }

  return (
    <>
      <header className="f-head"><div className="row"><Link className="icon-btn" href={`/field/land?id=${l.id}`} aria-label="Back"><Icon name="back" size={20} sw={2.4} /></Link>
        <div style={{ flex: 1 }}><div className="hello">{[l.land_code, titleCase(l.town || l.location || '')].filter(Boolean).join(', ')}</div><h1>New site visit</h1></div></div></header>
      <form className="f-form" onSubmit={submit} noValidate>
        <div className="cam-row">
          <label className="cam"><span className="ci"><Icon name="visit" size={26} /></span>Property photos<small>Land, house, road, boundaries</small>
            <input type="file" accept="image/*" capture="environment" multiple hidden onChange={(e) => { add(e.target.files, 'property'); e.target.value = ''; }} /></label>
          <label className="cam deed"><span className="ci"><Icon name="deed" size={26} /></span>Deed photos<small>Every page, clear &amp; flat</small>
            <input type="file" accept="image/*" capture="environment" multiple hidden onChange={(e) => { add(e.target.files, 'deed'); e.target.value = ''; }} /></label>
        </div>
        <div className="from-gallery"><span>From your gallery:</span>{(['property', 'deed'] as const).map((k) => <label key={k} className="btn btn-line btn-sm">{k === 'deed' ? 'Deed photos' : 'Property photos'}<input type="file" accept="image/*" multiple hidden onChange={(e) => { add(e.target.files, k); e.target.value = ''; }} /></label>)}</div>
        <div className="thumbs">{shots.map((s) => (
          <div key={s.id} className={`t${s.done ? ' done' : ''}`}><img src={s.url} alt="" /><span className="tag">{s.kind === 'deed' ? 'DEED' : 'PHOTO'}</span>
            {!busy && !s.done && <button type="button" onClick={() => remove(s.id)} aria-label="Remove">✕</button>}
            <div className="bar" style={{ width: `${s.progress * 100}%` }} /></div>))}</div>
        <div className="field"><label>Visit date</label><input type="date" name="visit_date" defaultValue={today()} /></div>
        <div className="field"><label>What did you see?</label><textarea name="notes" rows={5} placeholder="Road access, land shape, boundaries, house condition, water/electricity, what the owner said…" /></div>
        <div className="gps"><Icon name="pin" size={20} />
          <span>{gps || (coords ? <><b style={{ color: 'var(--green)' }}>Location saved</b> <span className="muted small">±{coords.acc} m</span></> : l.lat == null ? 'Stand on the land and save its place. It goes on the office map.' : 'Save where you are now with this visit')}</span>
          <button type="button" className="btn btn-line btn-sm" onClick={locate}>{coords ? 'Update' : 'Get location'}</button></div>
        <div className="sticky-save">
          <button className="btn btn-primary btn-lg btn-block" type="submit" disabled={!!busy}>
            {busy ? <><span className="spin" /> {busy}</> : <><Icon name="check" size={20} sw={2.6} />Save visit</>}</button>
          <div className="err-msg" style={{ textAlign: 'center' }}>{err}</div>
        </div>
      </form>
    </>
  );
}
