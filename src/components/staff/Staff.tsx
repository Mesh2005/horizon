'use client';
// Login gate + shared state for the staff apps: who is logged in, dropdown lists, and a refresh signal.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore, type FormEvent, type ReactNode } from 'react';
import { api, ApiError, forget, load as loadUrl, peek, setUnauthorizedHandler, warm, watch } from '@/lib/client/api';
import type { Lists, SessionUser } from '@/lib/types';
import PlayMotion from '@/components/PlayMotion';
import FeedbackProvider from './Feedback';
import { Spinner } from './bits';

interface StaffCtx {
  me: SessionUser;
  lists: Lists;
  setLists: (l: Lists) => void;
  listValues: (name: keyof Lists) => string[];
  /** Increments after any change, so pages re-load their data. */
  version: number;
  refresh: () => void;
  logout: () => Promise<void>;
}

const Ctx = createContext<StaffCtx | null>(null);
export function useStaff() { const c = useContext(Ctx); if (!c) throw new Error('StaffGate missing'); return c; }

/** What the screens need. It is loaded before staff open them, so moving between screens does not wait for the server. */
const SCREENS = { field: ['/api/lands', '/api/visits?mine=1'], office: ['/api/alerts', '/api/lands', '/api/dashboard', '/api/buyers', '/api/inquiries', '/api/visits', '/api/map-key', '/api/tasks', '/api/staff', '/api/deals', '/api/offers', '/api/progress'], admin: ['/api/users', '/api/activity', '/api/report'] };
function neededFirst(path: string): string[] {
  if (path.startsWith('/field')) return ['/api/lands'];
  const [, , page, id] = path.split('/');
  if (!page) return ['/api/dashboard', '/api/lands', '/api/map-key'];
  if (id) return page === 'lands' ? [`/api/lands/${id}`, `/api/lands/${id}/buyers`] : [`/api/buyers/${id}/matches`];
  const pages: Record<string, string[]> = { team: ['/api/users'], 'follow-ups': ['/api/tasks'], sales: ['/api/deals', '/api/offers'], reports: ['/api/report'], visits: ['/api/visits', '/api/tasks'] };
  return pages[page] ?? [`/api/${page}`];
}

export function StaffGate({ appName, subtitle, children, redirectField }: { appName: string; subtitle: string; children: ReactNode; redirectField?: boolean }) {
  const [me, setMe] = useState<SessionUser | null | undefined>(undefined);
  const [lists, setLists] = useState<Lists | null>(null);
  const [version, setVersion] = useState(0);

  const load = useCallback(async () => {
    try {
      const first = Promise.all([api<SessionUser>('/api/me'), api<Lists>('/api/lists')]);
      warm(...neededFirst(location.pathname)); // together with the login check, not after it
      const [u, l] = await first;
      if (redirectField && u.role === 'field') { location.href = '/field'; return; }
      setLists(l);
      setMe(u);
    } catch { setMe(null); }
  }, [redirectField]);

  useEffect(() => {
    load();
    setUnauthorizedHandler(() => setMe((cur) => { if (!cur) return cur; queueMicrotask(forget); return null; }));
    return () => setUnauthorizedHandler(null);
  }, [load]);

  const refresh = useCallback(() => setVersion((n) => n + 1), []);
  const logout = useCallback(async () => { await api('/api/logout', { method: 'POST' }).catch(() => {}); setMe(null); forget(); }, []);

  const role = me?.role, field = !redirectField;
  useEffect(() => { // at a quiet moment after opening, and again after every change
    if (!role) return;
    const t = setTimeout(() => warm(...(field ? SCREENS.field : [...SCREENS.office, ...(role === 'admin' ? SCREENS.admin : [])])), 250);
    return () => clearTimeout(t);
  }, [role, field, version]);
  const value = useMemo<StaffCtx | null>(() => (me && lists ? { me, lists, setLists, listValues: (name) => (lists[name] || []).map((x) => x.value), version, refresh, logout } : null), [me, lists, version, refresh, logout]);

  if (me === undefined) return <Spinner big />;
  if (!value) return <AuthScreen appName={appName} subtitle={subtitle} onDone={load} />;
  return (
    <Ctx.Provider value={value}>
      <FeedbackProvider>{children}</FeedbackProvider>
    </Ctx.Provider>
  );
}

/** Login screen, or the one-time "create the admin account" screen on a fresh install. */
function AuthScreen({ appName, subtitle, onDone }: { appName: string; subtitle: string; onDone: () => void }) {
  const [needsSetup, setNeedsSetup] = useState<boolean | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { api<{ needsSetup: boolean }>('/api/setup-status').then((r) => setNeedsSetup(r.needsSetup)).catch(() => setNeedsSetup(false)); }, []);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      await api(needsSetup ? '/api/setup' : '/api/login', { method: 'POST', body: Object.fromEntries(new FormData(e.currentTarget)) });
      onDone();
    } catch (err) { setError(err instanceof ApiError ? err.message : 'Could not connect.'); setBusy(false); }
  };

  if (needsSetup === null) return <Spinner big />;
  return (
    <div className="auth">
      <div className="auth-art"><img className="auth-pic" src={`/film/3/still/${appName.includes('Field') ? 'land' : 'house'}.webp`} alt="" />
        <a className="brand" href="/" style={{ position: 'relative' }}><img className="logo" src="/brand/horizon-logo.svg" alt="Horizon" /></a>
        <div><h1>{appName}</h1><p>{subtitle}</p><PlayMotion /></div>
      </div>
      <div className="auth-form">
        <form className="auth-box" onSubmit={submit} noValidate>
          <h2>{needsSetup ? 'Create the admin account' : 'Welcome back'}</h2>
          <p className="muted" style={{ margin: '0 0 22px' }}>{needsSetup ? 'First time here. This account can add the rest of your team.' : 'Log in with the account your admin gave you.'}</p>
          {needsSetup && <div className="field"><label htmlFor="a-name">Your name</label><input id="a-name" name="name" autoComplete="name" required autoFocus /></div>}
          <div className="field"><label htmlFor="a-user">Username</label><input id="a-user" name="username" autoComplete="username" autoCapitalize="none" required autoFocus={!needsSetup} /></div>
          <div className="field"><label htmlFor="a-pass">Password</label>
            <input id="a-pass" name="password" type="password" autoComplete={needsSetup ? 'new-password' : 'current-password'} required />
            {needsSetup && <span className="hint">At least 8 characters.</span>}</div>
          <div className="err-msg" role="alert">{error}</div>
          <button className="btn btn-primary btn-lg btn-block" type="submit" disabled={busy}>{needsSetup ? 'Create account' : 'Log in'}</button>
        </form>
      </div>
    </div>
  );
}

/**
 * Loads JSON from the API; re-loads when `url` changes or after refresh(). Shows the last answer at once while it checks
 * for a newer one. `fresh` waits for the new answer instead: use it for forms, which only read their values once.
 */
export function useApi<T>(url: string | null, fresh = false) {
  const { version } = useStaff();
  const last = useSyncExternalStore(watch, () => (url && !fresh ? peek<T>(url) : undefined) ?? null, () => null);
  const [own, setOwn] = useState<{ url: string; data: T | null; error: string; gone: boolean } | null>(null);
  useEffect(() => {
    if (!url) return;
    let left = false;
    loadUrl<T>(url).then((data) => { if (!left) setOwn({ url, data: fresh ? data : null, error: '', gone: false }); })
      .catch((e: Error) => { if (!left) setOwn({ url, data: null, error: e.message || 'Could not connect.', gone: e instanceof ApiError && [403, 404].includes(e.status) }); });
    return () => { left = true; };
  }, [url, version, fresh]);
  const mine = own?.url === url ? own : null, data = fresh ? mine?.data ?? null : last;
  // One failed check does not take away what is already on the screen
  return { data, error: mine?.error && (!data || mine.gone) ? mine.error : '' };
}
