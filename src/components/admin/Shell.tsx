'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createContext, useContext, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { api, load } from '@/lib/client/api';
import type { Alerts } from '@/lib/types';
import Icon from '@/components/staff/Icon';
import Modal, { ModalHead } from '@/components/staff/Modal';
import { useFeedback } from '@/components/staff/Feedback';
import { useApi, useStaff } from '@/components/staff/Staff';
import QuickSearch from './QuickSearch';
import Bell, { useNews } from './Bell';
import PlayMotion from '@/components/PlayMotion';
import LandFormProvider from './LandForm';

const NAV: ({ href: string; title: string; icon: string; admin?: boolean; badge?: 'due' | 'inquiries' } | { sec: string; admin?: boolean })[] = [
  { href: '/admin', title: 'Dashboard', icon: 'dash' },
  { href: '/admin/follow-ups', title: 'Follow-ups', icon: 'log', badge: 'due' },
  { href: '/admin/lands', title: 'Lands', icon: 'land' },
  { href: '/admin/buyers', title: 'Buyers', icon: 'buyer' },
  { href: '/admin/inquiries', title: 'Website inquiries', icon: 'inbox', badge: 'inquiries' },
  { href: '/admin/visits', title: 'Site visits', icon: 'visit' },
  { href: '/admin/sales', title: 'Sales', icon: 'sale' },
  { sec: 'Admin', admin: true },
  { href: '/admin/reports', title: 'Reports & targets', icon: 'chart', admin: true },
  { href: '/admin/team', title: 'Team', icon: 'team', admin: true },
  { href: '/admin/settings', title: 'Settings & import', icon: 'gear', admin: true },
  { href: '/admin/activity', title: 'Activity log', icon: 'sheet', admin: true },
];

const ShellCtx = createContext<{ toggleNav: () => void; search: () => void }>({ toggleNav: () => {}, search: () => {} });
export const useShell = () => useContext(ShellCtx);

export default function Shell({ children }: { children: ReactNode }) {
  const { me, logout } = useStaff();
  const path = usePathname();
  const [navOpen, setNavOpen] = useState(false);
  const [find, setFind] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);
  const isAdmin = me.role === 'admin';

  const { data: alerts } = useApi<Alerts>('/api/alerts');
  useNews(alerts);
  // Looks for news every minute, and at once when staff come back to this tab
  useEffect(() => {
    const look = () => { if (!document.hidden || (typeof Notification !== 'undefined' && Notification.permission === 'granted')) load('/api/alerts').catch(() => {}); };
    const t = setInterval(look, 60000);
    document.addEventListener('visibilitychange', look);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', look); };
  }, []);
  const shell = useMemo(() => ({ toggleNav: () => setNavOpen((o) => !o), search: () => setFind(true) }), []);
  useEffect(() => { setNavOpen(false); scrollTo({ top: 0 }); }, [path]);

  const active = (href: string) => (href === '/admin' ? path === '/admin' : path.startsWith(href));
  return (
    <ShellCtx.Provider value={shell}>
      <LandFormProvider>
        <div className={`shell${navOpen ? ' nav-open' : ''}`} onClick={(e) => { if ((e.target as HTMLElement).classList.contains('shell')) setNavOpen(false); }}>
          <aside className="side">
            <Link className="brand" href="/admin"><img className="logo" src="/brand/horizon-logo-light.svg" alt="Horizon" /><span style={{ fontWeight: 600, color: '#6d8278', fontSize: '.85rem' }}>Office</span></Link>
            <nav>
              {NAV.filter((r) => !r.admin || isAdmin).map((r) => 'sec' in r ? <div key={r.sec} className="sec">{r.sec}</div> : (
                <Link key={r.href} className={`nav-item${active(r.href) ? ' active' : ''}`} href={r.href}>
                  <Icon name={r.icon} />{r.title}{r.badge && !!alerts?.[r.badge] && <span className="count">{alerts[r.badge]}</span>}
                </Link>
              ))}
              <div className="sec">Links</div>
              <a className="nav-item" href="/field" target="_blank"><Icon name="visit" />Field app ↗</a>
              <a className="nav-item" href="/" target="_blank"><Icon name="globe" />Public website ↗</a>
            </nav>
            <PlayMotion className="nav-item play-side" />
            <div className="me">
              <div className="avatar">{(me.name[0] || '?').toUpperCase()}</div>
              <div style={{ minWidth: 0 }}><b>{me.name}</b><small>{me.super ? 'super admin' : me.role}</small></div>
              <button className="icon-btn" title="Change password" onClick={() => setPwOpen(true)}><Icon name="gear" size={17} /></button>
              <button className="icon-btn" title="Log out" onClick={logout}><Icon name="out" size={17} /></button>
            </div>
          </aside>
          <div className="main"><div key={path} className="page-in">{children}</div></div>
        </div>
        <QuickSearch open={find} setOpen={setFind} />
        <PasswordModal open={pwOpen} onClose={() => setPwOpen(false)} />
      </LandFormProvider>
    </ShellCtx.Provider>
  );
}

/** Sticky page header with the page title and its action buttons. */
export function Topbar({ title, children }: { title: ReactNode; children?: ReactNode }) {
  const { toggleNav, search } = useShell();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(scrollY > 4);
    addEventListener('scroll', on, { passive: true });
    return () => removeEventListener('scroll', on);
  }, []);
  return (
    <header className={`topbar${scrolled ? ' scrolled' : ''}`}>
      <button className="icon-btn menu" aria-label="Menu" onClick={toggleNav}><Icon name="menu" size={22} /></button>
      <h1>{title}</h1>
      <div className="acts">{children}</div>
      <button className="icon-btn find" aria-label="Search everything" title="Search everything (Ctrl+K)" onClick={search}><Icon name="search" size={20} /></button>
      <Bell />
    </header>
  );
}

function PasswordModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { toast } = useFeedback();
  const [error, setError] = useState('');
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try { await api('/api/me/password', { method: 'POST', body: Object.fromEntries(new FormData(e.currentTarget)) }); toast('Password changed'); onClose(); }
    catch (err) { setError((err as Error).message); }
  };
  return (
    <Modal open={open} onClose={() => { setError(''); onClose(); }} size="narrow">
      <form onSubmit={submit}>
        <ModalHead title="Change my password" onClose={onClose} />
        <div className="modal-body" style={{ display: 'grid', gap: 12 }}>
          <div className="field"><label>Current password</label><input type="password" name="current" autoComplete="current-password" required /></div>
          <div className="field"><label>New password</label><input type="password" name="password" autoComplete="new-password" required /><span className="hint">At least 8 characters.</span></div>
          <div className="err-msg">{error}</div>
        </div>
        <div className="modal-foot"><button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-primary">Change password</button></div>
      </form>
    </Modal>
  );
}
