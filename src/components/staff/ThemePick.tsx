'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/client/api';
import { isTheme, showTheme, type Theme } from '@/lib/client/theme';
import Icon from './Icon';

/** Saved with the account, so it is the same on every device of this person. */
export function useTheme() {
  const [theme, set] = useState<Theme>('light');
  useEffect(() => {
    const read = () => { let t: string | null = null; try { t = localStorage.getItem('hz.theme'); } catch { /* light */ } set(isTheme(t) ? t : 'light'); };
    read(); addEventListener('hz-theme', read);
    return () => removeEventListener('hz-theme', read);
  }, []);
  const choose = (t: Theme) => { showTheme(t); dispatchEvent(new Event('hz-theme')); api('/api/me', { method: 'PUT', body: { theme: t } }).catch(() => {}); };
  return { theme, choose };
}
const LOOKS: [Theme, string][] = [['light', 'Light'], ['dark', 'Dark'], ['auto', 'Same as this device']];
export function ThemePick() {
  const { theme, choose } = useTheme();
  return <section className="card card-pad"><h3>Light or dark</h3><div className="chips" role="group" aria-label="Light or dark">{LOOKS.map(([k, t]) => <button key={k} type="button" className={`chip${theme === k ? ' on' : ''}`} aria-pressed={theme === k} onClick={() => choose(k)}>{t}</button>)}</div></section>;
}
/** One tap between light and dark. */
export function ThemeButton({ className, words }: { className: string; words?: boolean }) {
  const { choose } = useTheme();
  const [dark, setDark] = useState(false);
  useEffect(() => { const read = () => setDark(document.documentElement.dataset.theme === 'dark'); read(); addEventListener('hz-theme', read); return () => removeEventListener('hz-theme', read); }, []);
  const say = dark ? 'Light mode' : 'Dark mode';
  return <button type="button" className={className} title={say} aria-label={say} onClick={() => choose(dark ? 'light' : 'dark')}><Icon name={dark ? 'sun' : 'moon'} size={words ? undefined : 19} />{words && say}</button>;
}
