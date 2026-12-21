'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useRef, useState, type FormEvent } from 'react';
import { flushSync } from 'react-dom';
import { api, compressImage, upload, withTransition } from '@/lib/client/api';
import { titleCase, today } from '@/lib/util';
import type { LandDetail } from '@/lib/types';
import Icon from '@/components/staff/Icon';
import { useFeedback } from '@/components/staff/Feedback';
import { useApi, useStaff } from '@/components/staff/Staff';
import { FieldError, FieldSkeleton } from '@/components/field/FieldShell';

interface Shot { id: number; file: File; kind: 'property' | 'deed'; url: string; progress: number; done: boolean }

export default function VisitPage() {
  const { id } = useParams<{ id: string }>();
  const { data: l, error } = useApi<LandDetail>(`/api/lands/${id}`);
  const { toast } = useFeedback();
  const { refresh } = useStaff();
  const [shots, setShots] = useState<Shot[]>([]);
  const [coords, setCoords] = useState<{ lat: number; lng: number; acc: number } | null>(null);
  const [gps, setGps] = useState('');
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [done, setDone] = useState(0);
  const visitId = useRef<number | null>(null); // kept if a photo fails, so a retry doesn't create a second visit
  const seq = useRef(0);

  if (error) return <FieldError msg={error} />;
  if (!l) return <FieldSkeleton />;

  const add = (files: FileList | null, kind: Shot['kind']) => {
    const imgs = [...(files || [])].filter((f) => f.type.startsWith('image/'));
    setShots((s) => [...s, ...imgs.map((file) => ({ id: ++seq.current, file, kind, url: URL.createObjectURL(file), progress: 0, done: false }))]);
    navigator.vibrate?.(15);
  };
  const remove = (sid: number) => setShots((s) => s.filter((x) => { if (x.id === sid) URL.revokeObjectURL(x.url); return x.id !== sid; }));
  const locate = () => {
    if (!navigator.geolocation) { toast('This phone cannot share location', 'err'); return; }
    setGps('Finding location…');
    navigator.geolocation.getCurrentPosition(
      (pos) => { setCoords({ lat: +pos.coords.latitude.toFixed(6), lng: +pos.coords.longitude.toFixed(6), acc: Math.round(pos.coords.accuracy) }); setGps(''); },
      (e) => setGps(e.code === 1 ? 'Location permission denied' : 'Could not get location'),
      { enableHighAccuracy: true, timeout: 15000 });
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const notes = String(fd.get('notes') || '');
    if (!shots.length && !notes.trim()) { setErr('Add some photos or a note first.'); return; }
    setErr('');
    try {
      setBusy('Saving visit…');
      if (!visitId.current) {
        visitId.current = (await api<{ id: number }>(`/api/lands/${l.id}/visits`, { method: 'POST', body: { visit_date: fd.get('visit_date'), notes, lat: coords?.lat, lng: coords?.lng } })).id;
      }
      const pending = shots.filter((s) => !s.done);
      let n = 0;
      for (const s of pending) {
        setBusy(`Uploading photo ${++n} of ${pending.length}…`);
        const form = new FormData();
        form.append('kind', s.kind); form.append('visit_id', String(visitId.current));
        form.append('files', await compressImage(s.file, s.kind === 'deed' ? 2600 : 1800, s.kind === 'deed' ? 0.88 : 0.82));
        await upload(`/api/lands/${l.id}/photos`, form, (p) => setShots((all) => all.map((x) => (x.id === s.id ? { ...x, progress: p } : x))));
        setShots((all) => all.map((x) => (x.id === s.id ? { ...x, done: true, progress: 1 } : x)));
      }
      navigator.vibrate?.([20, 40, 20]);
      refresh();
      withTransition(() => flushSync(() => setDone(shots.length || -1)));
    } catch (ex) {
      setErr((ex as Error).message + ' — tap Save again to retry. Nothing is lost.');
    }
    setBusy('');
  };

  if (done) {
    const n = Math.max(0, done);
    return (
      <div className="done-screen"><div>
        <div className="big"><svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5 9-10" /></svg></div>
        <h2 style={{ margin: '0 0 6px' }}>Visit saved!</h2>
        <p className="muted" style={{ margin: '0 0 24px' }}>{n} photo{n === 1 ? '' : 's'} sent to the office for {l.land_code}.</p>
        <div style={{ display: 'grid', gap: 10 }}><Link className="btn btn-primary btn-lg" href="/field">Back to lands</Link><Link className="btn btn-line btn-lg" href={`/field/land/${l.id}`}>View this land</Link></div>
      </div></div>
    );
  }

  return (
    <>
      <header className="f-head"><div className="row"><Link className="icon-btn" href={`/field/land/${l.id}`} aria-label="Back"><Icon name="back" size={20} sw={2.4} /></Link>
        <div style={{ flex: 1 }}><div className="hello">{l.land_code} · {titleCase(l.town || l.location || '')}</div><h1>New site visit</h1></div></div></header>
      <form className="f-form" onSubmit={submit} noValidate>
        <div className="cam-row">
          <label className="cam"><span className="ci"><Icon name="visit" size={26} /></span>Property photos<small>Land, house, road, boundaries</small>
            <input type="file" accept="image/*" capture="environment" multiple hidden onChange={(e) => { add(e.target.files, 'property'); e.target.value = ''; }} /></label>
          <label className="cam deed"><span className="ci"><Icon name="deed" size={26} /></span>Deed photos<small>Every page, clear &amp; flat</small>
            <input type="file" accept="image/*" capture="environment" multiple hidden onChange={(e) => { add(e.target.files, 'deed'); e.target.value = ''; }} /></label>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '.82rem', fontWeight: 600 }} className="muted"><span>Tip: tap again to add more. Choose from gallery too.</span>
          <label style={{ color: 'var(--green)', cursor: 'pointer' }}>Gallery<input type="file" accept="image/*" multiple hidden onChange={(e) => { add(e.target.files, 'property'); e.target.value = ''; }} /></label></div>
        <div className="thumbs">{shots.map((s) => (
          <div key={s.id} className={`t${s.done ? ' done' : ''}`}><img src={s.url} alt="" /><span className="tag">{s.kind === 'deed' ? 'DEED' : 'PHOTO'}</span>
            {!busy && !s.done && <button type="button" onClick={() => remove(s.id)} aria-label="Remove">✕</button>}
            <div className="bar" style={{ width: `${s.progress * 100}%` }} /></div>))}</div>
        <div className="field"><label>Visit date</label><input type="date" name="visit_date" defaultValue={today()} /></div>
        <div className="field"><label>What did you see?</label><textarea name="notes" rows={5} placeholder="Road access, land shape, boundaries, house condition, water/electricity, what the owner said…" /></div>
        <div className="gps"><Icon name="pin" size={20} />
          <span>{gps || (coords ? <><b style={{ color: 'var(--green)' }}>Location saved</b> <span className="muted small">±{coords.acc} m</span></> : "Save the land's GPS location")}</span>
          <button type="button" className="btn btn-line btn-sm" onClick={locate}>{coords ? 'Update' : 'Get location'}</button></div>
        <div className="sticky-save">
          <button className="btn btn-primary btn-lg btn-block" type="submit" disabled={!!busy}>
            {busy ? <><span className="spin" /> {busy}</> : <><Icon name="check" size={20} sw={2.6} />{visitId.current ? 'Retry save' : 'Save visit'}</>}</button>
          <div className="err-msg" style={{ textAlign: 'center' }}>{err}</div>
        </div>
      </form>
    </>
  );
}
