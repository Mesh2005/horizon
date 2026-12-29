'use client';
// Pieces of the land detail page: photo grid with uploader, visit form, buyer match rows.
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { api } from '@/lib/client/api';
import { today, waLink } from '@/lib/util';
import { landText } from './share';
import type { Buyer, LandDetail, MatchResult, Photo } from '@/lib/types';
import Icon from '@/components/staff/Icon';
import Modal, { ModalHead } from '@/components/staff/Modal';
import { useFeedback } from '@/components/staff/Feedback';
import { useStaff } from '@/components/staff/Staff';
import { changePhotos } from './landStore';
import { Empty, Ring, v } from '@/components/staff/bits';
import { uploadPhotos } from '@/components/staff/photos';

export function BuyerMatchRow({ m, land }: { m: MatchResult & { buyer: Buyer }; land: LandDetail }) {
  const wa = waLink(m.buyer.phone, landText(land, m.buyer.name));
  return (
    <div className="match-wrap"><Link className="match-row" href={`/admin/buyers/${m.buyer.id}`}><Ring pct={m.pct} />
      <div style={{ minWidth: 0 }}><b>{m.buyer.name}</b> <span className="small muted">{m.buyer.phone || ''}</span>
        <div className="reasons">{m.reasons.map((r) => <span key={r}>{r}</span>)}{m.misses.map((r) => <span key={r} className="miss">{r}</span>)}</div></div>
    </Link>{wa && <a className="icon-btn wa" href={wa} target="_blank" rel="noopener" title="Send this land on WhatsApp" aria-label={`Send this land to ${m.buyer.name} on WhatsApp`}><Icon name="wa" size={20} /></a>}</div>
  );
}

export function PhotoSection({ land, kind }: { land: LandDetail; kind: 'property' | 'deed' }) {
  const { toast, confirm, viewPhotos } = useFeedback();
  const { refresh } = useStaff();
  const list = land.photos.filter((p) => p.kind === kind);
  const [pending, setPending] = useState<{ urls: string[]; progress: number } | null>(null);
  const [over, setOver] = useState(false);
  const [drag, setDrag] = useState<number | null>(null);
  const [onto, setOnto] = useState<number | null>(null);

  const go = async (files: File[]) => {
    if (!files.length) return;
    setPending({ urls: files.map((f) => URL.createObjectURL(f)), progress: 0 });
    try {
      const n = await uploadPhotos(land.id, kind, files, (p) => setPending((s) => (s ? { ...s, progress: p } : s)));
      toast(`${n} photo${n > 1 ? 's' : ''} uploaded`); refresh();
    } catch (err) { toast((err as Error).message, 'err'); }
    setPending(null);
  };
  const patch = async (p: Photo, body: { is_cover?: boolean; show_public?: boolean }, msg?: string) => {
    changePhotos(land.id, (all) => all.map((x) => (body.is_cover ? { ...x, is_cover: x.id === p.id ? 1 : 0, show_public: x.id === p.id ? 1 : x.show_public } : x.id === p.id ? { ...x, show_public: body.show_public ? 1 : 0 } : x)));
    try { await api(`/api/photos/${p.id}`, { method: 'PATCH', body }); if (msg) toast(msg); } finally { refresh(); }
  };
  // The first photo is the main one, on the website and in every list
  const move = async (id: number, to: number) => {
    const ids = list.map((x) => x.id).filter((x) => x !== id); ids.splice(Math.max(0, to), 0, id);
    changePhotos(land.id, (all) => [...ids.map((x, i) => ({ ...all.find((p) => p.id === x)!, sort: i + 1, is_cover: i ? 0 : 1 })), ...all.filter((p) => p.kind !== 'property')]);
    try { await api(`/api/lands/${land.id}/photo-order`, { method: 'PUT', body: { ids } }); toast('Photo order saved'); } catch (e) { toast((e as Error).message, 'err'); }
    refresh();
  };
  const del = async (p: Photo) => {
    if (!(await confirm('Delete photo?', 'This photo will be removed permanently.', 'Delete', true))) return;
    changePhotos(land.id, (all) => all.filter((x) => x.id !== p.id));
    try { await api(`/api/photos/${p.id}`, { method: 'DELETE' }); toast('Photo deleted'); } finally { refresh(); }
  };

  return (
    <div className="card card-pad">
      <label className={`dropzone${over ? ' over' : ''}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); go([...e.dataTransfer.files]); }}>
        <Icon name="upload" size={22} /><div><b>Drop {kind} photos here</b> or click to choose</div>
        <div className="small">{kind === 'deed' ? 'Private — deed photos are never shown on the website.' : 'Photos are shrunk automatically for fast loading.'}</div>
        <input type="file" accept="image/*" multiple hidden onChange={(e) => { go([...(e.target.files || [])]); e.target.value = ''; }} />
      </label>
      {pending && <div className="photo-grid" style={{ marginTop: 12 }}>{pending.urls.map((u) => (
        <div key={u} className="photo pending"><img src={u} alt="" style={{ opacity: 0.5 }} /><div className="prog" style={{ width: `${pending.progress * 100}%` }} /></div>))}</div>}
      <div style={{ marginTop: 18 }}>
        {kind === 'property' && list.length > 1 && <p className="small muted" style={{ margin: '0 0 10px' }}>Drag the photos into the order you want, or use the arrows. The first one is the main photo.</p>}
        {list.length ? <div className="photo-grid stagger">{list.map((p, i) => (
          <div key={p.id} className={`photo${drag === p.id ? ' moving' : ''}${onto === p.id && drag !== p.id ? ' onto' : ''}`} style={v({ '--i': i })} draggable={kind === 'property' && list.length > 1}
            onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(p.id)); setDrag(p.id); }} onDragEnd={() => { setDrag(null); setOnto(null); }}
            onDragOver={(e) => { if (drag) { e.preventDefault(); setOnto(p.id); } }} onDrop={(e) => { if (!drag) return; e.preventDefault(); if (drag !== p.id) move(drag, i); setDrag(null); setOnto(null); }}>
            <img src={`/media/${p.id}?w=480`} alt="" loading="lazy" draggable={false} onClick={() => viewPhotos(list.map((x) => ({ src: `/media/${x.id}`, caption: kind === 'deed' ? 'Deed' : undefined })), i)} />
            <div className="flag">{!!p.is_cover && <span>★ Cover</span>}{kind === 'property' && !!p.show_public && !!land.is_public && <span>Web</span>}</div>
            <div className="tools">
              {kind === 'property' && <>
                {i > 0 && <button title="Move earlier" aria-label="Move earlier" onClick={() => move(p.id, i - 1)}>←</button>}{i < list.length - 1 && <button title="Move later" aria-label="Move later" onClick={() => move(p.id, i + 1)}>→</button>}
                <button className={p.is_cover ? 'on' : ''} title="Use as main photo" onClick={() => patch(p, { is_cover: true }, 'Main photo set')}>★</button>
                <button className={p.show_public ? 'on' : ''} title="Show on website" onClick={() => patch(p, { show_public: !p.show_public })}>Web</button></>}
              <button title="Delete" onClick={() => del(p)}><Icon name="trash" size={13} /></button>
            </div>
          </div>))}</div>
          : <Empty title={`No ${kind === 'deed' ? 'deed photos' : 'photos'} yet`}>Upload here, or the field team adds them from the field app.</Empty>}
      </div>
    </div>
  );
}

export function VisitModal({ land, open, onClose }: { land: LandDetail; open: boolean; onClose: () => void }) {
  const { toast } = useFeedback();
  const { refresh } = useStaff();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = e.currentTarget;
    const fd = new FormData(f);
    setBusy(true); setError('');
    try {
      const r = await api<{ id: number }>(`/api/lands/${land.id}/visits`, { method: 'POST', body: { visit_date: fd.get('visit_date'), notes: fd.get('notes') } });
      const p = (f.elements.namedItem('p') as HTMLInputElement).files, d = (f.elements.namedItem('d') as HTMLInputElement).files;
      if (p?.length) await uploadPhotos(land.id, 'property', [...p], undefined, r.id);
      if (d?.length) await uploadPhotos(land.id, 'deed', [...d], undefined, r.id);
      toast('Visit saved'); refresh(); onClose();
    } catch (err) { setError((err as Error).message); }
    setBusy(false);
  };
  return (
    <Modal open={open} onClose={onClose}>
      <form onSubmit={submit}>
        <ModalHead title={`Log a site visit · ${land.land_code}`} onClose={onClose} />
        <div className="modal-body" style={{ display: 'grid', gap: 14 }}>
          <div className="field"><label>Visit date</label><input type="date" name="visit_date" defaultValue={today()} /></div>
          <div className="field"><label>What did you see?</label><textarea name="notes" rows={4} placeholder="Road condition, boundaries, house condition, owner's comments…" /></div>
          <div className="field"><label>Property photos</label><input type="file" name="p" accept="image/*" multiple /></div>
          <div className="field"><label>Deed photos</label><input type="file" name="d" accept="image/*" multiple /></div>
          <div className="err-msg">{error}</div>
        </div>
        <div className="modal-foot"><button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? <><span className="spin" /> Saving…</> : 'Save visit'}</button></div>
      </form>
    </Modal>
  );
}
