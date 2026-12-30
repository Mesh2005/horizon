'use client';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { amend, api } from '@/lib/client/api';
import { splitList, STAGES, stageOf } from '@/lib/util';
import type { Buyer } from '@/lib/types';
import Modal, { ModalHead } from '@/components/staff/Modal';
import { useFeedback } from '@/components/staff/Feedback';
import { useStaff } from '@/components/staff/Staff';

export default function BuyerForm({ buyer: b, open, onClose }: { buyer?: Buyer; open: boolean; onClose: () => void }) {
  return <Modal open={open} onClose={onClose} size="wide">{open && <Body b={b} onClose={onClose} />}</Modal>;
}

function Body({ b, onClose }: { b?: Buyer; onClose: () => void }) {
  const { me, listValues, refresh } = useStaff();
  const { toast, confirm } = useFeedback();
  const router = useRouter();
  const [types, setTypes] = useState(() => new Set(splitList(b?.property_types)));
  const [must, setMust] = useState(() => new Set(splitList(b?.must_have)));
  const [error, setError] = useState('');
  const toggle = (set: Set<string>, fn: (s: Set<string>) => void, v: string) => { const n = new Set(set); if (n.has(v)) n.delete(v); else n.add(v); fn(n); };
  const val = (k: keyof Buyer) => (b?.[k] == null ? '' : String(b[k]));

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const body = { ...Object.fromEntries(new FormData(e.currentTarget)), property_types: [...types], must_have: [...must] };
    try {
      if (b) { await api(`/api/buyers/${b.id}`, { method: 'PUT', body }); toast('Saved'); refresh(); onClose(); }
      else { const r = await api<{ id: number }>('/api/buyers', { method: 'POST', body }); refresh(); onClose(); router.push(`/admin/buyers/${r.id}`); }
    } catch (err) { setError((err as Error).message); }
  };
  const del = async () => {
    if (!b || !(await confirm('Delete buyer?', `${b.name} goes to the recycle bin. You can bring them back for 30 days.`, 'Delete', true))) return;
    await api(`/api/buyers/${b.id}`, { method: 'DELETE' }); onClose(); toast('Buyer deleted');
    amend<Buyer[]>('/api/buyers', (l) => l.filter((x) => x.id !== b.id)); router.push('/admin/buyers'); refresh();
  };

  return (
    <form onSubmit={submit}>
      <ModalHead title={b ? 'Edit buyer' : 'Add a buyer'} onClose={onClose} />
      <div className="modal-body"><div className="grid-3">
        <div className="field"><label>Name *</label><input name="name" defaultValue={val('name')} required autoFocus /></div>
        <div className="field"><label>Phone</label><input name="phone" defaultValue={val('phone')} inputMode="tel" /></div>
        <div className="field"><label>Email</label><input name="email" defaultValue={val('email')} type="email" /></div>
        <div className="field"><label>Budget from (Rs.)</label><input name="budget_min" defaultValue={val('budget_min')} placeholder="optional" /></div>
        <div className="field"><label>Budget up to (Rs.)</label><input name="budget_max" defaultValue={val('budget_max')} placeholder="e.g. 15 Mn" /></div>
        <div className="field"><label>Max km from Kurunegala</label><input name="max_distance_km" defaultValue={val('max_distance_km')} inputMode="decimal" /></div>
        <div className="field"><label>Min perches</label><input name="perches_min" defaultValue={val('perches_min')} inputMode="decimal" /></div>
        <div className="field"><label>Max perches</label><input name="perches_max" defaultValue={val('perches_max')} inputMode="decimal" /></div>
        <div className="field"><label>Stage</label><select name="stage" defaultValue={b ? stageOf(b) : 'New'}>{STAGES.map((s) => <option key={s}>{s}</option>)}</select></div>
        <div className="field span-all"><label>Preferred areas or roads <span className="muted">(comma separated)</span></label><input name="areas" defaultValue={val('areas')} placeholder="e.g. Kandy Road, Millawa, Malkaduwa" /></div>
        <div className="field span-all"><label>Property type</label><div className="chips">
          {listValues('property_type').map((t) => <button key={t} type="button" className={`chip${types.has(t) ? ' on' : ''}`} onClick={() => toggle(types, setTypes, t)}>{t}</button>)}</div>
          <span className="hint">None selected = any type</span></div>
        <div className="field span-all"><label>Must have</label><div className="chips">
          {listValues('selling_point').map((t) => <button key={t} type="button" className={`chip${must.has(t) ? ' on' : ''}`} onClick={() => toggle(must, setMust, t)}>{t}</button>)}</div></div>
        <div className="field"><label>Source</label><input name="source" defaultValue={val('source')} placeholder="Phone call, Facebook…" /></div>
        <div className="field span-2"><label>Notes</label><input name="notes" defaultValue={val('notes')} /></div>
      </div><div className="err-msg">{error}</div></div>
      <div className="modal-foot">
        {b && me.role === 'admin' && <button type="button" className="btn btn-danger" style={{ marginRight: 'auto' }} onClick={del}>Delete</button>}
        <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" type="submit">{b ? 'Save' : 'Add buyer & find matches'}</button>
      </div>
    </form>
  );
}
