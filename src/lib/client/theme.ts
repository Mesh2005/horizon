'use client';
export type Theme = 'light' | 'dark' | 'auto';
export const isTheme = (v: unknown): v is Theme => v === 'light' || v === 'dark' || v === 'auto';
export function showTheme(t: Theme) {
  try { localStorage.setItem('hz.theme', t); } catch { /* only for this visit then */ }
  document.documentElement.dataset.theme = t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
}
