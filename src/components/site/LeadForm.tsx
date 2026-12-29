'use client';
import { useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { api, withTransition } from '@/lib/client/api';
import { flushSync } from 'react-dom';
import { useSiteStrict, type LeadKind } from './SiteProvider';
import { CheckIcon } from './icons';

const TABS: [LeadKind, string][] = [['sell', 'Sell my land'], ['buy', 'Find land for me'], ['contact', 'Ask a question']];

export default function LeadForm() {
  const { tab, setTab, draft } = useSiteStrict();
  const tabsRef = useRef<HTMLDivElement>(null);
  const [glider, setGlider] = useState({ left: 0, width: 0 });
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState<{ name: string; phone: string } | null>(null);

  // Slide the highlight under the active tab.
  useLayoutEffect(() => {
    const place = () => {
      const b = tabsRef.current?.querySelector<HTMLButtonElement>(`[data-kind="${tab}"]`);
      if (b) setGlider({ left: b.offsetLeft, width: b.offsetWidth });
    };
    place();
    addEventListener('resize', place);
    return () => removeEventListener('resize', place);
  }, [tab]);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    if (!data.name?.trim() || !data.phone?.trim()) { setError('Please enter your name and phone number.'); return; }
    setSending(true); setError('');
    try {
      await api('/api/public/inquiries', { method: 'POST', body: { ...data, kind: tab } });
      withTransition(() => flushSync(() => setDone({ name: data.name.trim().split(' ')[0], phone: data.phone })));
    } catch (err) { setError((err as Error).message); setSending(false); }
  };

  const show = (...kinds: LeadKind[]) => !kinds.includes(tab);
  return (
    <div className="form-main">
      <div className="tabs" role="tablist" ref={tabsRef}>
        <span className="glider" aria-hidden="true" style={{ left: glider.left, width: glider.width }} />
        {TABS.map(([k, label]) => (
          <button key={k} role="tab" data-kind={k} aria-selected={tab === k} onClick={() => { setTab(k); setError(''); }}>{label}</button>
        ))}
      </div>
      {done ? (
        <div className="success-state">
          <div className="check"><CheckIcon /></div>
          <h3 style={{ fontFamily: 'var(--display)', fontSize: '1.6rem', margin: '0 0 6px' }}>Thank you, {done.name}!</h3>
          <p style={{ color: 'var(--ink-2)', margin: 0 }}>We received your details and will call you on {done.phone} soon.</p>
        </div>
      ) : (
        <form onSubmit={submit} noValidate>
          <input className="hp" type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
          <div className="fields">
            <div className="field"><label htmlFor="f-name">Your name *</label><input id="f-name" name="name" required autoComplete="name" /></div>
            <div className="field"><label htmlFor="f-phone">Phone / WhatsApp *</label><input id="f-phone" name="phone" type="tel" required autoComplete="tel" placeholder="07X XXX XXXX" /></div>
            <div className="field" hidden={show('sell', 'buy')}><label htmlFor="f-area">{tab === 'buy' ? 'Preferred area' : 'Where is the land?'}</label><input key={draft.area} defaultValue={draft.area} id="f-area" name="area" placeholder="Village, road or town" /></div>
            <div className="field" hidden={show('sell', 'buy')}><label htmlFor="f-type">Property type</label>
              <select id="f-type" name="property_type" defaultValue=""><option value="">Choose…</option><option>Land only</option><option>With house</option><option>With building</option></select></div>
            <div className="field" hidden={show('sell', 'buy')}><label htmlFor="f-perches">{tab === 'buy' ? 'Minimum size (perches)' : 'Size (perches)'}</label><input key={draft.perches} defaultValue={draft.perches} id="f-perches" name="perches" inputMode="decimal" placeholder="e.g. 20" /></div>
            <div className="field" hidden={show('sell')}><label htmlFor="f-price">Expected price (Rs.)</label><input id="f-price" name="price" inputMode="numeric" placeholder="e.g. 12,000,000" /></div>
            <div className="field" hidden={show('buy')}><label htmlFor="f-budget">Budget up to (Rs.)</label><input id="f-budget" name="budget_max" inputMode="numeric" placeholder="e.g. 15,000,000" /></div>
            <div className="field full"><label htmlFor="f-msg">Anything else?</label><textarea id="f-msg" name="message" placeholder="Road access, deed type, when you need it…" /></div>
          </div>
          <div className="form-foot">
            <button className="btn btn-green" type="submit" disabled={sending}>{sending ? 'Sending…' : "Send — we'll call you"}</button>
            <span className={`form-msg${error ? ' err' : ''}`} role="status">{error}</span>
          </div>
        </form>
      )}
    </div>
  );
}
