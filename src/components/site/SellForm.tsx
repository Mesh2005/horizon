'use client';
import { useState, type FormEvent } from 'react';
import { api } from '@/lib/client/api';
import { parseLKR, parseNum } from '@/lib/util';
import { CheckIcon } from './icons';
import { PlotDrawing } from './LandMotion';

const SQFT = 272.25; // one perch
const n = (x: number) => Math.round(x).toLocaleString('en-US');

/** Owners offer their land here. The drawing beside it takes the size they enter. */
export default function SellForm({ intro }: { intro: React.ReactNode }) {
  const [size, setSize] = useState(''), [unit, setUnit] = useState<'perches' | 'acres'>('perches'), [each, setEach] = useState('');
  const [error, setError] = useState(''), [sending, setSending] = useState(false), [done, setDone] = useState('');
  const amount = parseNum(size), perches = amount && amount > 0 ? +(amount * (unit === 'acres' ? 160 : 1)).toFixed(2) : null;
  const price = parseLKR(each), total = perches && price ? Math.round(perches * price) : null;
  // 5 perches is small, 4 acres and more fills the drawing
  const scale = perches ? Math.min(1, Math.max(0.42, 0.42 + (Math.log(perches / 5) / Math.log(128)) * 0.58)) : 0.72;

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    if (!f.name.trim() || !f.phone.trim()) { setError('Please enter your name and phone number.'); return; }
    if (!f.area.trim()) { setError('Please tell us where the land is.'); return; }
    const message = [f.deed && `Deed: ${f.deed}`, f.road && `Road to the land: ${f.road}`, price && `Asking Rs. ${n(price)} per perch`, f.map.trim() && `Map: ${f.map.trim()}`, f.more.trim()].filter(Boolean).join('\n');
    setSending(true); setError('');
    try {
      await api('/api/public/inquiries', { method: 'POST', body: { website: f.website, kind: 'sell', name: f.name, phone: f.phone, area: f.area, property_type: f.property_type, perches, price: total, message } });
      setDone(f.name.trim().split(' ')[0]);
    } catch (err) { setError((err as Error).message); setSending(false); }
  };

  return (
    <div className="wrap sell-grid">
      <div className="sell-intro">
        {intro}
        <div className="sell-plot" style={{ '--s': scale } as React.CSSProperties}><PlotDrawing /></div>
        <p className="sell-size" role="status">{perches ? `${n(perches * SQFT)} square feet${total ? `, Rs. ${n(total)} in total` : ''}` : 'Enter the size and see your land here'}</p>
      </div>
      <div className="sell-card" id="offer">
        {done ? <div className="success-state"><div className="check"><CheckIcon /></div><h2>Thank you, {done}</h2><p>We have the details of your land and will call you to arrange a visit.</p></div> : (
          <form onSubmit={submit} noValidate>
            <h2>Tell us about your land</h2>
            <input className="hp" type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
            <div className="sell-fields">
              <div className="field full"><label htmlFor="s-area">Where is the land? *</label><input id="s-area" name="area" required placeholder="Village, road or town" /></div>
              <div className="field"><label htmlFor="s-size">Size</label><div className="sell-unit"><input id="s-size" inputMode="decimal" value={size} onChange={(e) => setSize(e.target.value)} placeholder="e.g. 20" />
                <select aria-label="Unit" value={unit} onChange={(e) => setUnit(e.target.value as 'perches')}><option value="perches">perches</option><option value="acres">acres</option></select></div></div>
              <div className="field"><label htmlFor="s-price">Price per perch (Rs.)</label><input id="s-price" inputMode="decimal" value={each} onChange={(e) => setEach(e.target.value)} placeholder="Leave empty if not sure" /></div>
              <div className="field"><label htmlFor="s-type">What is on it?</label><select id="s-type" name="property_type" defaultValue="Land only"><option value="Land only">Only land</option><option value="With house">A house</option><option value="With building">A building</option></select></div>
              <div className="field"><label htmlFor="s-deed">Deed</label><select id="s-deed" name="deed" defaultValue=""><option value="">Not sure</option>{['Sinnakkara', 'Bim Saviya', 'Swarnabhoomi', 'Jayabhoomi', 'Grant', 'Permit'].map((d) => <option key={d}>{d}</option>)}</select></div>
              <div className="field"><label htmlFor="s-road">Road to the land</label><select id="s-road" name="road" defaultValue=""><option value="">Choose…</option><option>Main road</option><option>Tar or concrete road</option><option>Gravel road</option><option>Footpath only</option></select></div>
              <div className="field"><label htmlFor="s-map">Google Maps link</label><input id="s-map" name="map" inputMode="url" placeholder="If you have one" /></div>
              <div className="field"><label htmlFor="s-name">Your name *</label><input id="s-name" name="name" required autoComplete="name" /></div>
              <div className="field"><label htmlFor="s-phone">Phone or WhatsApp *</label><input id="s-phone" name="phone" type="tel" required autoComplete="tel" placeholder="07X XXX XXXX" /></div>
              <div className="field full"><label htmlFor="s-more">Anything else?</label><textarea id="s-more" name="more" rows={2} placeholder="Water, electricity, trees, when you want to sell" /></div>
            </div>
            <button className="btn btn-green" type="submit" disabled={sending}>{sending ? 'Sending…' : 'Offer my land'}</button>
            <p className={`form-msg${error ? ' err' : ''}`} role="status">{error}</p>
            <p className="land-small">Your name and number are never shown on the website.</p>
          </form>
        )}
      </div>
    </div>
  );
}
