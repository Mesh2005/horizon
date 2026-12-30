'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { look, sendAll, waiting } from '@/lib/client/outbox';
import Icon from '@/components/staff/Icon';
import { useFeedback } from '@/components/staff/Feedback';
import { useStaff } from '@/components/staff/Staff';
import { useWaiting } from './WaitingVisits';

export default function FieldShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { me, refresh } = useStaff(), { toast } = useFeedback();
  const [online, setOnline] = useState(true);
  const left = useWaiting().length;

  useEffect(() => {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/field/sw.js', { scope: '/field' }).then(() => navigator.serviceWorker.ready).then((r) => { if (navigator.onLine) r.active?.postMessage('keep'); }).catch(() => {});
    const on = () => setOnline(navigator.onLine);
    on();
    addEventListener('online', on); addEventListener('offline', on);
    return () => { removeEventListener('online', on); removeEventListener('offline', on); };
  }, []);
  // Sends what waits on this phone: now, when the signal is back, when the app is opened again, and every half minute
  useEffect(() => {
    let stop = false;
    const go = () => { if (navigator.onLine && !document.hidden) sendAll(me.id).then((n) => { if (n && !stop) { refresh(); toast(n === 1 ? 'A waiting visit was sent to the office' : `${n} waiting visits were sent to the office`); } }).catch(() => {}); };
    look().then(go);
    const t = setInterval(() => { if (waiting().length) go(); }, 30_000);
    addEventListener('online', go); document.addEventListener('visibilitychange', go);
    return () => { stop = true; clearInterval(t); removeEventListener('online', go); document.removeEventListener('visibilitychange', go); };
  }, [me.id, refresh, toast]);
  useEffect(() => { scrollTo({ top: 0 }); }, [path]);

  const tab = path.startsWith('/field/new') ? 'new' : path.startsWith('/field/mine') ? 'mine' : 'home';
  return (
    <>
      {!online && <div className="offline-bar">No signal. Your visits wait on this phone.</div>}
      <div className="f-app">
        <div className="f-page page-in" key={path}>{children}</div>
        <nav className="f-tabs">
          <Link href="/field" className={tab === 'home' ? 'active' : ''}><Icon name="land" size={22} />Lands</Link>
          <Link href="/field/new" className={tab === 'new' ? 'active' : ''} aria-label="Add land"><span className="add"><Icon name="plus" size={26} sw={2.6} /></span></Link>
          <Link href="/field/mine" className={tab === 'mine' ? 'active' : ''}><Icon name="visit" size={22} />My visits{left > 0 && <span className="left" aria-label={`${left} waiting`}>{left}</span>}</Link>
        </nav>
      </div>
    </>
  );
}

export const FieldSkeleton = () => (
  <div style={{ padding: '20px 16px', display: 'grid', gap: 12 }}><div className="sk" style={{ height: 60 }} /><div className="sk" style={{ height: 96 }} /><div className="sk" style={{ height: 96 }} /></div>
);

export const FieldError = ({ msg }: { msg: string }) => (
  <div className="empty"><b>Could not load</b>{msg}<p><button className="btn btn-primary" onClick={() => location.reload()}>Try again</button></p></div>
);
