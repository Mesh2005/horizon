// Small display pieces shared by the staff apps.
import type { CSSProperties, ReactNode } from 'react';
import { phones, statusClass } from '@/lib/util';

export const StatusPill = ({ s }: { s: string | null | undefined }) => <span className={`pill ${statusClass(s)}`}>{s || '—'}</span>;

/** Beside a price that is open to offers. */
export const Negotiable = ({ l }: { l: { negotiable?: number | boolean } }) => (l.negotiable ? <span className="pill plain nego">Negotiable</span> : null);

export function TelLinks({ phone }: { phone: string | null | undefined }) {
  const list = phones(phone);
  if (!list.length) return <>—</>;
  return <>{list.map((p, i) => <span key={p}>{i > 0 && ' / '}<a href={`tel:${p.replace(/\s/g, '')}`} className="nowrap">{p}</a></span>)}</>;
}

export const Empty = ({ title, children, card }: { title: string; children?: ReactNode; card?: boolean }) =>
  <div className={card ? 'card empty' : 'empty'}><b>{title}</b>{children}</div>;

export const Skeleton = () => <><div className="sk" style={{ height: 110, marginBottom: 16 }} /><div className="sk" style={{ height: 340 }} /></>;

export const Spinner = ({ big }: { big?: boolean }) => (
  <div style={{ minHeight: big ? '100dvh' : 200, display: 'grid', placeItems: 'center' }}>
    <span className="spin" style={{ color: 'var(--green)', width: 28, height: 28 }} />
  </div>
);

export function Ring({ pct }: { pct: number }) {
  const c = pct >= 75 ? 'var(--green)' : pct >= 55 ? 'var(--sun)' : 'var(--muted)';
  return <div className="ring" style={{ '--p': pct, '--c': c } as CSSProperties}><span>{pct}%</span></div>;
}

export const v = (o: Record<string, string | number>) => o as CSSProperties;
