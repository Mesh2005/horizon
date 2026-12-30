'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import Icon from '@/components/staff/Icon';

export default function FieldShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [online, setOnline] = useState(true);

  useEffect(() => {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/field/sw.js', { scope: '/field' }).catch(() => {});
    const on = () => setOnline(navigator.onLine);
    on();
    addEventListener('online', on); addEventListener('offline', on);
    return () => { removeEventListener('online', on); removeEventListener('offline', on); };
  }, []);
  useEffect(() => { scrollTo({ top: 0 }); }, [path]);

  const tab = path.startsWith('/field/new') ? 'new' : path.startsWith('/field/mine') ? 'mine' : 'home';
  return (
    <>
      {!online && <div className="offline-bar">No internet. You can look around, but saving needs a connection.</div>}
      <div className="f-app">
        <div className="f-page page-in" key={path}>{children}</div>
        <nav className="f-tabs">
          <Link href="/field" className={tab === 'home' ? 'active' : ''}><Icon name="land" size={22} />Lands</Link>
          <Link href="/field/new" className={tab === 'new' ? 'active' : ''} aria-label="Add land"><span className="add"><Icon name="plus" size={26} sw={2.6} /></span></Link>
          <Link href="/field/mine" className={tab === 'mine' ? 'active' : ''}><Icon name="visit" size={22} />My visits</Link>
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
