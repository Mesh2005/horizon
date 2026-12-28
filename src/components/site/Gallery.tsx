'use client';
import { useEffect, useRef, useState } from 'react';
import LandPlan from './LandPlan';

export default function Gallery({ photos, code }: { photos: string[]; code: string }) {
  const dlg = useRef<HTMLDialogElement>(null);
  const [idx, setIdx] = useState(0);
  const open = (i: number) => { setIdx(i); dlg.current?.showModal(); };
  const step = (d: number) => setIdx((i) => (i + d + photos.length) % photos.length);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!dlg.current?.open) return;
      if (e.key === 'ArrowRight') step(1);
      if (e.key === 'ArrowLeft') step(-1);
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  });

  const vt = { viewTransitionName: `land-${code}` };
  if (!photos.length) return <div className="gallery one"><div className="placeholder" style={vt}><LandPlan look="pale" view="130 205 950 460" /><span>Photos coming soon</span></div></div>;
  const g = photos.slice(0, 3);
  return (
    <>
      <div className={`gallery${g.length === 1 ? ' one' : g.length === 2 ? ' two' : ''}`}>
        {g.map((p, i) => (
          <button key={p} style={{ border: 0, padding: 0 }} onClick={() => open(i)} aria-label={`Open photo ${i + 1}`}>
            <img src={p} alt="" {...(i === 0 ? { style: vt } : { loading: 'lazy' as const })} />
          </button>
        ))}
      </div>
      {photos.length > 3 && <p style={{ margin: '10px 0 0' }}><button className="btn btn-line btn-sm" onClick={() => open(0)}>View all {photos.length} photos</button></p>}
      <dialog className="lightbox" ref={dlg} onClick={(e) => { if (e.target === dlg.current) dlg.current.close(); }}>
        <button className="lb-btn lb-close" aria-label="Close" onClick={() => dlg.current?.close()}>✕</button>
        <button className="lb-btn lb-prev" aria-label="Previous" onClick={() => step(-1)}>‹</button>
        <img src={photos[idx % photos.length]} alt="" />
        <button className="lb-btn lb-next" aria-label="Next" onClick={() => step(1)}>›</button>
      </dialog>
    </>
  );
}
