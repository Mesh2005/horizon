'use client';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { api } from '@/lib/client/api';
import type { Lists } from '@/lib/types';
import { useFeedback } from '@/components/staff/Feedback';
import RoadField from '@/components/staff/RoadField';
import { useStaff } from '@/components/staff/Staff';

export default function NewLand() {
  const { me, listValues, refresh } = useStaff();
  const { toast } = useFeedback();
  const router = useRouter();
  const [err, setErr] = useState('');
  const [road, setRoad] = useState('');
  const [busy, setBusy] = useState(false);
  const opt = (name: keyof Lists) => <><option value="">Choose…</option>{listValues(name).map((x) => <option key={x}>{x}</option>)}</>;

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true); setErr('');
    try {
      const r = await api<{ id: number; land_code: string }>('/api/lands', { method: 'POST', body: Object.fromEntries(new FormData(e.currentTarget)) });
      toast(`Added ${r.land_code}`); refresh();
      router.push(`/field/visit?land=${r.id}`);
    } catch (ex) { setErr((ex as Error).message); setBusy(false); }
  };

  return (
    <>
      <header className="f-head"><div className="row"><div style={{ flex: 1 }}><div className="hello">Found a new land?</div><h1>Add land</h1></div></div></header>
      <form className="f-form" onSubmit={submit} noValidate>
        <div className="field"><label>Owner phone</label><input name="owner_phone" type="tel" inputMode="tel" placeholder="07X XXX XXXX" /></div>
        <div className="field"><label>Owner name</label><input name="owner_name" />{!me.super && <span className="hint">Only the super admin sees the owner after saving</span>}</div>
        <div className="field"><label>Village / exact location</label><input name="location" placeholder="Near temple, junction…" /></div>
        <div className="grid-2" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <div className="field"><label>Town / area</label><input name="town" /></div>
          <RoadField label="Road" name="road_facing" value={road} onChange={setRoad} />
          <div className="field"><label>Perches</label><input name="perches" inputMode="decimal" /></div>
          <div className="field"><label>Asking price (Rs.)</label><input name="total_price" inputMode="decimal" placeholder="e.g. 12.5 Mn" /><label className="tick"><input type="checkbox" name="negotiable" value="1" />Negotiable</label></div>
          <div className="field"><label>Type</label><select name="property_type">{opt('property_type')}</select></div>
          <div className="field"><label>Deed</label><select name="deed_type">{opt('deed_type')}</select></div>
        </div>
        <div className="field"><label>Notes</label><textarea name="notes" rows={3} /></div>
        <input type="hidden" name="lead_source" value="Field team" />
        <div className="sticky-save"><button className="btn btn-primary btn-lg btn-block" type="submit" disabled={busy}>Save &amp; start visit</button>
          <div className="err-msg" style={{ textAlign: 'center' }}>{err}</div></div>
      </form>
    </>
  );
}
