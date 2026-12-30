'use client';
// Login screen, or the one-time "create the admin account" screen on a fresh install.
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Outfit } from 'next/font/google';
import { api, ApiError } from '@/lib/client/api';
import { loggedInHere } from '@/lib/client/login';
import '@/styles/login.css';
import { Spinner } from './bits';
import LiveLogo from './LiveLogo';

const display = Outfit({ subsets: ['latin'], weight: ['500', '600'], variable: '--font-display', display: 'swap' });

/** `onDone` loads the app, and finishes when this screen is replaced (or when that failed). */
export default function Login({ appName, subtitle, onDone }: { appName: string; subtitle: string; onDone: () => Promise<void> }) {
  const [needsSetup, setNeedsSetup] = useState<boolean | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState(false);
  const [caps, setCaps] = useState(false);
  const pass = useRef<HTMLInputElement>(null);
  useEffect(() => { api<{ needsSetup: boolean }>('/api/setup-status').then((r) => setNeedsSetup(r.needsSetup)).catch(() => setNeedsSetup(false)); }, []);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true); setError('');
    let problem = '';
    try {
      await api(needsSetup ? '/api/setup' : '/api/login', { method: 'POST', body: data });
      loggedInHere();
      await onDone();
    } catch (err) { problem = err instanceof ApiError ? err.message : 'Could not connect. Check your internet and try again.'; }
    // Still here after a good login only when the app itself could not load
    setBusy(false);
    if (problem) { setError(problem); pass.current?.select(); pass.current?.focus(); }
  };
  const capsCheck = (e: KeyboardEvent) => setCaps(e.getModifierState?.('CapsLock') ?? false);

  if (needsSetup === null) return <Spinner big />;
  return (
    <div className={`login ${display.variable}`}>
      <div className="login-brand"><LiveLogo busy={busy} /></div>
      <main className="login-main">
        <form onSubmit={submit} noValidate>
          <h1>{needsSetup ? 'Create the admin account' : `Log in to ${appName}`}</h1>
          <p className="login-lead">{needsSetup ? 'First time here. This account can add the rest of your team.' : subtitle}</p>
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
          {!needsSetup && <p className="login-help">Forgot your password? Ask the super admin to set a new one.</p>}
        </form>
        <footer className="login-foot"><span>© {new Date().getFullYear()} Horizon</span><a href="/">Go to the website</a></footer>
      </main>
    </div>
  );
}
