'use client';
import { useState } from 'react';
import { useStaff } from './Staff';

const TYPE = '\u0000type';

/** The road a land faces: one of the list, or any other road typed by hand. A typed road is saved on that land only, never in the list. */
export default function RoadField({ label, value, onChange, id = 'road-facing', name }: { label: string; value: string; onChange: (road: string) => void; id?: string; name?: string }) {
  const roads = useStaff().listValues('road');
  const [typing, setTyping] = useState(() => !!value && !roads.includes(value));
  /** Typed the same as a road of the list: use the spelling of the list, so filters find it. */
  const tidy = () => { const v = value.trim(), same = roads.find((r) => r.toLowerCase() === v.toLowerCase()); if ((same || v) !== value) onChange(same || v); };
  return (
    <div className="field"><label htmlFor={id}>{label}</label>
      {typing ? <>
        <input id={id} name={name} autoFocus={!value} value={value} maxLength={80} placeholder="Type the road name" onChange={(e) => onChange(e.target.value)} onBlur={tidy} />
        <span className="hint">Saved only on this land. The website shows it when the land is listed. <button type="button" className="as-link" onClick={() => { setTyping(false); onChange(''); }}>Choose from the list</button></span>
      </> : <select id={id} name={name} value={value} onChange={(e) => { const v = e.target.value; if (v === TYPE) { setTyping(true); onChange(''); } else onChange(v); }}>
        <option value="">Choose…</option>{value && !roads.includes(value) && <option>{value}</option>}{roads.map((r) => <option key={r}>{r}</option>)}<option value={TYPE}>Type another road…</option></select>}
    </div>
  );
}
