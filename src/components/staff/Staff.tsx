'use client';
// Login gate + shared state for the staff apps: who is logged in, dropdown lists, and a refresh signal.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { api, ApiError, forget, load as loadUrl, peek, setUnauthorizedHandler, warm, watch } from '@/lib/client/api';
import type { Lists, SessionUser } from '@/lib/types';
import FeedbackProvider from './Feedback';
import { Spinner } from './bits';
import Login from './Login';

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
    let leaving = false;
    try {
      const who = api<SessionUser>('/api/me').then((u) => { if (u.role === 'partner') { leaving = true; location.href = '/partner'; } return u; });
      const first = Promise.all([who, api<Lists>('/api/lists')]);
      warm(...neededFirst(location.pathname)); // together with the login check, not after it
      const [u, l] = await first;
      if (redirectField && u.role === 'field') { location.href = '/field'; return; }
      setLists(l);
      setMe(u);
    } catch { if (!leaving) setMe(null); } // the lists are for staff, so they fail for a partner who is on the way to their own page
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
  if (!value) return <Login appName={appName} subtitle={subtitle} onDone={load} />;
  return (
    <Ctx.Provider value={value}>
      <FeedbackProvider>{children}</FeedbackProvider>
    </Ctx.Provider>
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
