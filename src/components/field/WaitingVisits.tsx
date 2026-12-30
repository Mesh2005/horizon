'use client';
import { useState, useSyncExternalStore } from 'react';
import { sendAll, throwAway, waiting, watchWaiting, type Waiting } from '@/lib/client/outbox';
import { fmtDate } from '@/lib/util';
import Icon from '@/components/staff/Icon';
import { useFeedback } from '@/components/staff/Feedback';
import { useStaff } from '@/components/staff/Staff';

const NONE: Waiting[] = [];
export const useWaiting = () => { const { me } = useStaff(); return useSyncExternalStore(watchWaiting, waiting, () => NONE).filter((v) => v.user === me.id); };

/** On "My visits": what is still on this phone. */
export default function WaitingVisits() {
  const { me, refresh } = useStaff(), { toast, confirm } = useFeedback(), mine = useWaiting();
  const [busy, setBusy] = useState(false);
  if (!mine.length) return null;
  const send = async () => {
    setBusy(true);
    const n = await sendAll(me.id, true);
    setBusy(false);
    if (n) { refresh(); toast(n === 1 ? 'Visit sent to the office' : `${n} visits sent to the office`); } else toast('Not sent yet. It is tried again by itself.', 'err');
  };
  const del = async (v: Waiting) => { if (await confirm('Delete this visit?', 'The office never got it. Its note and photos are lost.', 'Delete', true)) await throwAway(v.key); };
  return <section className="f-wait"><h2>Waiting on this phone</h2>
    {mine.map((v) => { const left = v.shots.filter((s) => !s.done).length; return <div key={v.key}><span><b>{[v.land_code, v.place].filter(Boolean).join(', ')}</b><small>{fmtDate(v.visit_date)}, {left} photo{left === 1 ? '' : 's'} to send</small>{v.problem && <small className="bad">The office did not take it: {v.problem}</small>}</span>
      {v.problem && <button className="icon-btn" aria-label="Delete this visit" onClick={() => del(v)}><Icon name="trash" size={18} /></button>}</div>; })}
    <button className="btn btn-primary btn-block" disabled={busy} onClick={send}>{busy ? <><span className="spin" /> Sending…</> : 'Send now'}</button></section>;
}
