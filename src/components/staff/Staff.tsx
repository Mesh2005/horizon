'use client';
// Login gate + shared state for the staff apps: who is logged in, dropdown lists, and a refresh signal.
import { createContext, useCallback, useContext, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { api, ApiError, seen, setUnauthorizedHandler } from '@/lib/client/api';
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

export function StaffGate({ appName, subtitle, children, redirectField }: { appName: string; subtitle: string; children: ReactNode; redirectField?: boolean }) {
  const [me, setMe] = useState<SessionUser | null | undefined>(undefined);
  const [lists, setLists] = useState<Lists | null>(null);
  const [version, setVersion] = useState(0);

  const load = useCallback(async () => {
    try {
      const [u, l] = await Promise.all([api<SessionUser>('/api/me'), api<Lists>('/api/lists')]);
      if (redirectField && u.role === 'field') { location.href = '/field'; return; }
      setLists(l);
      setMe(u);
    } catch { setMe(null); }
  }, [redirectField]);

  useEffect(() => {
    load();
    setUnauthorizedHandler(() => setMe((cur) => (cur ? null : cur)));
    return () => setUnauthorizedHandler(null);
  }, [load]);

  const refresh = useCallback(() => setVersion((n) => n + 1), []);
  const logout = useCallback(async () => { await api('/api/logout', { method: 'POST' }).catch(() => {}); setMe(null); }, []);

  if (me === undefined) return <Spinner big />;
  if (me === null || !lists) return <AuthScreen appName={appName} subtitle={subtitle} onDone={load} />;
  const listValues = (name: keyof Lists) => (lists[name] || []).map((x) => x.value);
  return (
    <Ctx.Provider value={{ me, lists, setLists, listValues, version, refresh, logout }}>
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
  const [state, setState] = useState<{ data: T | null; error: string; loading: boolean }>(() => ({ data: (!fresh && url && (seen.get(url) as T)) || null, error: '', loading: true }));
  useEffect(() => {
    if (!url) return;
    const ac = new AbortController();
    setState((s) => ({ ...s, data: (!fresh && (seen.get(url) as T)) || s.data, loading: true }));
    api<T>(url, { signal: ac.signal })
      .then((data) => { if (ac.signal.aborted) return; seen.set(url, data); setState({ data, error: '', loading: false }); })
      .catch((e: Error) => { if (!ac.signal.aborted) setState({ data: null, error: e.message, loading: false }); });
    return () => ac.abort();
  }, [url, version, fresh]);
  return state;
}
