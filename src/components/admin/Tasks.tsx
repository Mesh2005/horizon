'use client';
// Follow-up calls and planned visits: the form, the "done" box and one line of a list.
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { api } from '@/lib/client/api';
import { addDays, fmtDate, titleCase, todayLK, waLink } from '@/lib/util';
import type { LandRow, Buyer, Task } from '@/lib/types';
import Icon from '@/components/staff/Icon';
import Modal, { ModalHead } from '@/components/staff/Modal';
import { useFeedback } from '@/components/staff/Feedback';
import { useApi, useStaff } from '@/components/staff/Staff';

export interface About { land_id?: number | null; buyer_id?: number | null; inquiry_id?: number | null; label?: string }
export const landLabel = (l: { land_code: string | null; town?: string | null; location?: string | null }) => [l.land_code, titleCase(l.town || l.location || '')].filter(Boolean).join(', ');
export const dayLabel = (d: string) => { const t = todayLK(); return d === t ? 'Today' : d === addDays(t, 1) ? 'Tomorrow' : d === addDays(t, -1) ? 'Yesterday' : fmtDate(d); };
const about = (t: Task) => (t.buyer_id ? t.buyer_name : t.inquiry_id ? t.inquiry_name || 'Land owner' : null) || (t.land_id ? `Owner of ${landLabel({ ...t, land_code: t.land_code })}` : 'Reminder');
const linkOf = (t: Task) => (t.buyer_id ? `/admin/buyers/${t.buyer_id}` : t.land_id ? `/admin/lands/${t.land_id}` : t.inquiry_id ? '/admin/inquiries' : null);
export const tel = (p: string) => `tel:${p.split(/[/,]/)[0].replace(/\s/g, '')}`;

/** Choosing a land by typing its ID or area. */
export function LandPick({ name, value, onPick }: { name?: string; value: number | null; onPick: (id: number | null) => void }) {
  const { data } = useApi<LandRow[]>('/api/lands');
  return <select name={name} value={value ?? ''} onChange={(e) => onPick(Number(e.target.value) || null)}><option value="">Choose a land…</option>
    {(data || []).filter((l) => l.id === value || !['Sold', 'Dropped'].includes(l.status)).map((l) => <option key={l.id} value={l.id}>{landLabel(l)}</option>)}</select>;
}
export function BuyerPick({ name, value, onPick, empty = 'Not in the buyers list' }: { name?: string; value: number | null; onPick: (b: Buyer | null) => void; empty?: string }) {
  const { data } = useApi<Buyer[]>('/api/buyers');
  return <select name={name} value={value ?? ''} onChange={(e) => onPick(data?.find((b) => b.id === Number(e.target.value)) ?? null)}><option value="">{empty}</option>
    {(data || []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>;
}
export function StaffPick({ name, value, empty }: { name: string; value?: number | null; empty?: string }) {
  const { data } = useApi<{ id: number; name: string }[]>('/api/staff');
  // Without the key the browser keeps the first choice from before the names had arrived
  return <select key={data ? 'ready' : 'wait'} name={name} defaultValue={value ?? ''}>{empty && <option value="">{empty}</option>}{(data || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>;
}

const QUICK_DAYS: [string, number][] = [['Tomorrow', 1], ['In 3 days', 3], ['Next week', 7], ['In a month', 30]];

export function TaskModal({ open, onClose, type = 'call', about: ab, task, date }: { open: boolean; onClose: () => void; type?: 'call' | 'visit'; about?: About; task?: Task; date?: string }) {
  return <Modal open={open} onClose={onClose}>{open && <TaskForm onClose={onClose} type={task?.type ?? type} ab={ab} task={task} date={date} />}</Modal>;
}

function TaskForm({ onClose, type, ab, task: t, date }: { onClose: () => void; type: 'call' | 'visit'; ab?: About; task?: Task; date?: string }) {
  const { me, refresh } = useStaff();
  const { toast } = useFeedback();
  const [due, setDue] = useState(t?.due_date ?? date ?? addDays(todayLK(), 1));
  const [land, setLand] = useState<number | null>(t?.land_id ?? ab?.land_id ?? null);
  const [buyer, setBuyer] = useState<number | null>(t?.buyer_id ?? ab?.buyer_id ?? null);
  const [error, setError] = useState('');
  const visit = type === 'visit', pick = !t && !ab;
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const body = { type, due_date: due, due_time: f.get('due_time'), note: f.get('note'), user_id: f.get('user_id'), land_id: land, buyer_id: buyer, inquiry_id: ab?.inquiry_id };
    try { await api(t ? `/api/tasks/${t.id}` : '/api/tasks', { method: t ? 'PATCH' : 'POST', body }); toast(visit ? `Visit planned: ${dayLabel(due)}` : `Reminder set: ${dayLabel(due)}`); refresh(); onClose(); }
    catch (err) { setError((err as Error).message); }
  };
  const remove = async () => { await api(`/api/tasks/${t!.id}`, { method: 'DELETE' }); toast('Removed'); refresh(); onClose(); };
  return (
    <form onSubmit={submit}>
      <ModalHead title={t ? (visit ? 'Change visit' : 'Change reminder') : visit ? 'Plan a visit' : 'Set a follow-up call'} onClose={onClose} />
      <div className="modal-body"><div className="grid-2">
        {(ab?.label || t) && <p className="span-all" style={{ margin: 0 }}>For <b>{ab?.label ?? about(t!)}</b></p>}
        <div className="field span-all"><label htmlFor="t-date">{visit ? 'Visit date' : 'Call on'}</label><input id="t-date" type="date" value={due} onChange={(e) => setDue(e.target.value)} required />
          <div className="chips">{QUICK_DAYS.map(([text, n]) => <button key={n} type="button" className="chip" aria-pressed={due === addDays(todayLK(), n)} onClick={() => setDue(addDays(todayLK(), n))}>{text}</button>)}</div></div>
        <div className="field"><label htmlFor="t-time">Time <span className="muted">(optional)</span></label><input id="t-time" type="time" name="due_time" defaultValue={t?.due_time ?? ''} /></div>
        <div className="field"><label>{visit ? 'Who goes' : 'Who calls'}</label><StaffPick name="user_id" value={t ? t.user_id : me.id} empty={t && !t.user_id ? 'Nobody yet' : undefined} /></div>
        {(pick || (visit && !ab?.land_id && !t)) && <div className="field"><label>Land</label><LandPick value={land} onPick={setLand} /></div>}
        {(pick || (visit && !ab?.buyer_id && !t)) && <div className="field"><label>Buyer</label><BuyerPick value={buyer} onPick={(b) => setBuyer(b?.id ?? null)} empty="No buyer" /></div>}
        <div className="field span-all"><label htmlFor="t-note">Note</label><textarea id="t-note" name="note" rows={3} defaultValue={t?.note ?? ''} placeholder={visit ? 'Meet at the junction, bring the plan…' : 'What to ask or tell them…'} /></div>
      </div><div className="err-msg">{error}</div></div>
      <div className="modal-foot">{t && <button type="button" className="btn btn-danger" style={{ marginRight: 'auto' }} onClick={remove}>Remove</button>}
        <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-primary">Save</button></div>
    </form>
  );
}

/** Marks a call or visit as done, and sets the next one in the same step. */
export function DoneModal({ task: t, onClose }: { task: Task | null; onClose: () => void }) {
  const { refresh } = useStaff();
  const { toast } = useFeedback();
  const [next, setNext] = useState('');
  const [error, setError] = useState('');
  const close = () => { setNext(''); setError(''); onClose(); };
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try { await api(`/api/tasks/${t!.id}`, { method: 'PATCH', body: { done: true, result: new FormData(e.currentTarget).get('result'), next_date: next || undefined } }); toast(next ? `Done. Next: ${dayLabel(next)}` : 'Done'); refresh(); close(); }
    catch (err) { setError((err as Error).message); }
  };
  return (
    <Modal open={!!t} onClose={close} size="narrow">{t && <form onSubmit={submit}>
      <ModalHead title={t.type === 'visit' ? 'Visit done' : 'Call done'} onClose={close} />
      <div className="modal-body" style={{ display: 'grid', gap: 14 }}>
        <p style={{ margin: 0 }}><b>{about(t)}</b></p>
        <div className="field"><label htmlFor="d-result">What happened?</label><textarea id="d-result" name="result" rows={3} autoFocus placeholder="Interested, will talk to family…" /></div>
        <div className="field"><label htmlFor="d-next">{t.type === 'visit' ? 'Visit again on' : 'Call again on'} <span className="muted">(optional)</span></label><input id="d-next" type="date" value={next} onChange={(e) => setNext(e.target.value)} />
          <div className="chips">{QUICK_DAYS.map(([text, n]) => <button key={n} type="button" className="chip" aria-pressed={next === addDays(todayLK(), n)} onClick={() => setNext(next === addDays(todayLK(), n) ? '' : addDays(todayLK(), n))}>{text}</button>)}</div></div>
        <div className="err-msg">{error}</div>
      </div>
      <div className="modal-foot"><button type="button" className="btn btn-ghost" onClick={close}>Cancel</button><button className="btn btn-primary">Mark done</button></div>
    </form>}</Modal>
  );
}

export function TaskLine({ t, onDone, onEdit, showDay = true }: { t: Task; onDone: (t: Task) => void; onEdit?: (t: Task) => void; showDay?: boolean }) {
  const late = !t.done_at && t.due_date < todayLK(), href = linkOf(t), wa = t.type === 'call' ? waLink(t.phone) : null;
  return (
    <div className={`task${late ? ' late' : ''}`}>
      <span className={`task-kind ${t.type}`}><Icon name={t.type === 'visit' ? 'pin' : 'phone'} size={16} /></span>
      <div className="task-body">
        <b>{href ? <Link href={href}>{t.type === 'visit' && t.land_id ? landLabel(t) : about(t)}</Link> : about(t)}</b>
        <small>{[showDay || late ? dayLabel(t.due_date) : '', t.due_time, t.type === 'visit' ? t.buyer_name && `with ${t.buyer_name}` : t.buyer_id && t.land_code, t.user_name && `${t.type === 'visit' ? 'Goes' : 'Calls'}: ${t.user_name}`].filter(Boolean).join(' · ')}</small>
        {(t.result || t.note) && <p>{t.result || t.note}</p>}
      </div>
      {!t.done_at && <div className="task-acts">
        {t.type === 'call' && t.phone && <a className="btn btn-line btn-sm" href={tel(t.phone)} aria-label={`Call ${about(t)}`}><Icon name="phone" size={14} />Call</a>}
        {wa && <a className="btn btn-line btn-sm wa" href={wa} target="_blank" rel="noopener" aria-label={`WhatsApp ${about(t)}`}><Icon name="wa" size={15} />WhatsApp</a>}
        {onEdit && <button className="btn btn-line btn-sm" onClick={() => onEdit(t)}><Icon name="edit" size={14} />Change</button>}
        <button className="btn btn-line btn-sm" onClick={() => onDone(t)}><Icon name="check" size={14} sw={2.6} />Done</button>
      </div>}
    </div>
  );
}

/** "Follow up" on a land, a buyer or an inquiry. Shows the next date when there is one. */
export function FollowUp({ about: ab, small }: { about: About; small?: boolean }) {
  const { data } = useApi<Task[]>('/api/tasks');
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState<Task | null>(null);
  const next = data?.find((t) => !t.done_at && t.type === 'call' && (ab.buyer_id ? t.buyer_id === ab.buyer_id : ab.inquiry_id ? t.inquiry_id === ab.inquiry_id : t.land_id === ab.land_id && !t.buyer_id && !t.inquiry_id));
  const size = small ? ' btn-sm' : '';
  return <>
    {next ? <button className={`btn btn-line${size}${next.due_date <= todayLK() ? ' due' : ''}`} onClick={() => setDone(next)} title="Click when the call is made"><Icon name="log" size={small ? 14 : 16} />{next.due_date < todayLK() ? 'Late call' : 'Next call'}: {dayLabel(next.due_date).replace(/^[TY]/, (c) => c.toLowerCase())}</button>
      : <button className={`btn btn-line${size}`} onClick={() => setOpen(true)}><Icon name="log" size={small ? 14 : 16} />Remind me to call</button>}
    <TaskModal open={open} onClose={() => setOpen(false)} about={ab} /><DoneModal task={done} onClose={() => setDone(null)} />
  </>;
}
