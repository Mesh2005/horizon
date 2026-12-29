'use client';
// Login screen, or the one-time "create the admin account" screen on a fresh install.
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Outfit } from 'next/font/google';
import { api, ApiError } from '@/lib/client/api';
import { isReduced } from '@/lib/client/motion';
import PlayMotion from '@/components/PlayMotion';
import '@/styles/login.css';
import { Spinner } from './bits';
import Icon from './Icon';
import { loginScene, type LoginScene } from './loginScene';

const display = Outfit({ subsets: ['latin'], weight: ['500'], variable: '--font-display', display: 'swap' });

/** `onDone` loads the app, and finishes when this screen is replaced (or when that failed). */
export default function Login({ appName, subtitle, onDone }: { appName: string; subtitle: string; onDone: () => Promise<void> }) {
  const [needsSetup, setNeedsSetup] = useState<boolean | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState(false);
  const [caps, setCaps] = useState(false);
  const view = useRef<HTMLDivElement>(null), scene = useRef<LoginScene | null>(null), pass = useRef<HTMLInputElement>(null);
  useEffect(() => { api<{ needsSetup: boolean }>('/api/setup-status').then((r) => setNeedsSetup(r.needsSetup)).catch(() => setNeedsSetup(false)); }, []);

  const ready = needsSetup !== null;
  useEffect(() => {
    const host = view.current; if (!ready || !host) return;
    let gone = false;
    const plain = () => { host.dataset.still = ''; }; // the evening picture without movement
    loginScene(host, isReduced).then((s) => { if (gone) s?.dispose(); else if (s) scene.current = s; else plain(); }).catch(plain);
    return () => { gone = true; scene.current?.dispose(); scene.current = null; };
  }, [ready]);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true); setError(''); scene.current?.enter(true);
    let problem = '';
    try {
      await api(needsSetup ? '/api/setup' : '/api/login', { method: 'POST', body: data });
      await onDone();
    } catch (err) { problem = err instanceof ApiError ? err.message : 'Could not connect. Check your internet and try again.'; }
    // Still here after a good login only when the app itself could not load
    setBusy(false); scene.current?.enter(false);
    if (problem) { setError(problem); pass.current?.select(); pass.current?.focus(); }
  };
  const capsCheck = (e: KeyboardEvent) => setCaps(e.getModifierState?.('CapsLock') ?? false);

  if (!ready) return <Spinner big />;
  return (
    <div className={`login ${display.variable}`} data-busy={busy || undefined}>
      <div className="login-view" ref={view} aria-hidden="true">
        <picture><source media="(max-width: 860px)" srcSet="/land/m-dusk.webp" /><img src="/land/d-dusk.webp" alt="" /></picture>
      </div>
      <a className="login-logo" href="/" aria-label="Horizon website"><img src="/brand/horizon-logo-light.svg" alt="Horizon" /></a>
      <div className="login-name"><h1>{appName}</h1><p>{subtitle}</p><PlayMotion className="login-play" /></div>
      <main className="login-panel">
        <form onSubmit={submit} noValidate>
          <h2>{needsSetup ? 'Create the admin account' : 'Welcome back'}</h2>
          <p className="login-lead">{needsSetup ? 'First time here. This account can add the rest of your team.' : 'Log in with the account your admin gave you.'}</p>
          {needsSetup && <div className="login-field"><label htmlFor="a-name">Your name</label><input id="a-name" name="name" autoComplete="name" required autoFocus /></div>}
          <div className="login-field"><label htmlFor="a-user">Username</label><input id="a-user" name="username" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} required autoFocus={!needsSetup} aria-invalid={!!error} /></div>
          <div className="login-field"><label htmlFor="a-pass">Password</label>
            <div className="login-pass">
              <input ref={pass} id="a-pass" name="password" type={shown ? 'text' : 'password'} autoComplete={needsSetup ? 'new-password' : 'current-password'} autoCapitalize="none" autoCorrect="off" spellCheck={false} required onKeyUp={capsCheck} onBlur={() => setCaps(false)} aria-invalid={!!error} aria-describedby="a-note" />
              <button type="button" aria-pressed={shown} aria-label="Show password" onClick={() => setShown(!shown)}>{shown ? 'Hide' : 'Show'}</button>
            </div>
            <span className="login-note" id="a-note" aria-live="polite">{caps ? 'Caps Lock is on.' : needsSetup ? 'At least 8 characters.' : ''}</span></div>
          <div className="login-error" role="alert">{error && <p>{error}</p>}</div>
          <button className="login-go" type="submit" disabled={busy}>{busy ? <><i className="spin" />{needsSetup ? 'Creating account' : 'Logging in'}</> : needsSetup ? 'Create account' : 'Log in'}</button>
          {!needsSetup && <p className="login-help">Forgot your password? Ask your admin.</p>}
        </form>
        <a className="login-back" href="/"><Icon name="back" size={16} />Horizon website</a>
      </main>
    </div>
  );
}
