'use client';
// Toasts, confirm boxes and the full-screen photo viewer, available anywhere in the staff apps.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { ApiError, isSaving, watch } from '@/lib/client/api';
import Modal from './Modal';

type ToastFn = (msg: string, type?: 'ok' | 'err') => void;
type ConfirmFn = (title: string, text: string, okLabel?: string, danger?: boolean) => Promise<boolean>;
type ViewerFn = (list: { src: string; caption?: string }[], start?: number) => void;

const Ctx = createContext<{ toast: ToastFn; confirm: ConfirmFn; viewPhotos: ViewerFn } | null>(null);
export function useFeedback() { const c = useContext(Ctx); if (!c) throw new Error('FeedbackProvider missing'); return c; }

interface Toast { id: number; msg: string; type: 'ok' | 'err'; out?: boolean }

export default function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const seq = useRef(0);
  const toast = useCallback<ToastFn>((msg, type = 'ok') => {
    const id = ++seq.current;
    setToasts((t) => [...t, { id, msg, type }]);
    setTimeout(() => {
      setToasts((t) => t.map((x) => (x.id === id ? { ...x, out: true } : x)));
      setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 320);
    }, type === 'err' ? 5000 : 2800);
  }, []);

  // A button that did not work always says so
  useEffect(() => {
    const on = (e: PromiseRejectionEvent) => { if (e.reason instanceof ApiError) { e.preventDefault(); if (e.reason.status !== 401) toast(e.reason.message, 'err'); } };
    addEventListener('unhandledrejection', on);
    return () => removeEventListener('unhandledrejection', on);
  }, [toast]);
  const busy = useSyncExternalStore(watch, isSaving, () => false);

  const [ask, setAsk] = useState<{ title: string; text: string; ok: string; danger: boolean; resolve: (v: boolean) => void } | null>(null);
  const confirm = useCallback<ConfirmFn>((title, text, ok = 'Yes, continue', danger = false) =>
    new Promise((resolve) => setAsk({ title, text, ok, danger, resolve })), []);
  const answer = (v: boolean) => { ask?.resolve(v); setAsk(null); };

  const [viewer, setViewer] = useState<{ list: { src: string; caption?: string }[]; i: number } | null>(null);
  const viewPhotos = useCallback<ViewerFn>((list, start = 0) => { if (list.length) setViewer({ list, i: start }); }, []);

  const value = useMemo(() => ({ toast, confirm, viewPhotos }), [toast, confirm, viewPhotos]);
  return (
    <Ctx.Provider value={value}>
      {children}
      {busy && <div className="working" role="status" aria-label="Saving" />}
      <div className="toasts">
        {toasts.map((t) => <div key={t.id} className={`toast${t.type === 'err' ? ' err' : ''}${t.out ? ' out' : ''}`}>{t.type === 'err' ? '⚠️' : '✓'} <span>{t.msg}</span></div>)}
      </div>
      <Modal open={!!ask} onClose={() => answer(false)} size="narrow">
        {ask && <>
          <div className="modal-head"><h2>{ask.title}</h2></div>
          <div className="modal-body"><p style={{ margin: 0 }}>{ask.text}</p></div>
          <div className="modal-foot">
            <button className="btn btn-ghost" onClick={() => answer(false)}>Cancel</button>
            <button className={`btn ${ask.danger ? 'btn-danger' : 'btn-primary'}`} onClick={() => answer(true)} autoFocus>{ask.ok}</button>
          </div>
        </>}
      </Modal>
      <Viewer state={viewer} setState={setViewer} />
    </Ctx.Provider>
  );
}

function Viewer({ state, setState }: { state: { list: { src: string; caption?: string }[]; i: number } | null; setState: (s: { list: { src: string; caption?: string }[]; i: number } | null) => void }) {
  const x0 = useRef<number | null>(null);
  const n = state?.list.length ?? 0;
  const go = (d: number) => state && setState({ ...state, i: (state.i + d + n) % n });
  useEffect(() => {
    if (!state) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  });
  const cur = state?.list[state.i];
  return (
    <Modal open={!!state} onClose={() => setState(null)} className="viewer">
      {cur && <div style={{ display: 'contents' }}
        onTouchStart={(e) => { x0.current = e.touches[0].clientX; }}
        onTouchEnd={(e) => { if (x0.current == null) return; const dx = e.changedTouches[0].clientX - x0.current; if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1); x0.current = null; }}>
        <img key={cur.src} src={cur.src} alt="" />
        <button className="vbtn v-close" aria-label="Close" onClick={() => setState(null)}>✕</button>
        {n > 1 && <><button className="vbtn v-prev" aria-label="Previous" onClick={() => go(-1)}>‹</button>
          <button className="vbtn v-next" aria-label="Next" onClick={() => go(1)}>›</button></>}
        <div className="v-cap">{state!.i + 1} / {n}{cur.caption ? ' · ' + cur.caption : ''}</div>
      </div>}
    </Modal>
  );
}
