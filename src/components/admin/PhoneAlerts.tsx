'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/client/api';
import { pushState, turnOff, turnOn, type PushState } from '@/lib/client/push';
import { useFeedback } from '@/components/staff/Feedback';
import Icon from '@/components/staff/Icon';

const SAY: Record<PushState, string> = {
  on: 'Alerts are on for this device.',
  off: 'Alerts are off for this device.',
  blocked: 'This browser blocks alerts from Horizon. Allow notifications for this site in the browser settings, then open this page again.',
  install: 'On an iPhone or iPad, first put Horizon on the home screen: tap Share, then "Add to Home Screen". Open Horizon from there and come back to this page.',
  none: 'This browser cannot receive alerts. Try Chrome, Edge or Safari.',
};

/** On My profile. Each phone or computer is turned on by itself. */
export default function PhoneAlerts() {
  const { toast } = useFeedback();
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { pushState().then(setState).catch(() => setState('off')); }, []);
  const go = async (fn: () => Promise<PushState>) => {
    setBusy(true);
    try { setState(await fn()); } catch (e) { toast((e as Error).message || 'Alerts could not be turned on. Please try again.', 'err'); }
    setBusy(false);
  };
  const test = async () => { try { await api('/api/push', { method: 'POST', body: { test: true } }); toast('Test sent. It arrives in a few seconds.'); } catch (e) { toast((e as Error).message, 'err'); } };
  return <section className="card card-pad"><h3>Phone alerts</h3>
    <p className="small muted" style={{ marginTop: -4 }}>Your phone or computer tells you about a new inquiry or a late payment, even when Horizon is closed. Turn it on once on each device.</p>
    <p role="status">{state ? SAY[state] : 'Checking this device…'}</p>
    {state === 'off' && <button className="btn btn-primary" disabled={busy} onClick={() => go(turnOn)}><Icon name="bell" size={16} />{busy ? 'Turning on…' : 'Turn on alerts here'}</button>}
    {state === 'on' && <div className="chips"><button className="btn btn-line" onClick={test}>Send a test</button><button className="btn btn-ghost" disabled={busy} onClick={() => go(turnOff)}>Turn off</button></div>}
  </section>;
}
