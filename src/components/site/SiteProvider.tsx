'use client';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { useRouter } from 'next/navigation';
import type { PublicLand } from '@/lib/types';
import { glideTo } from './SmoothScroll';
import { withTransition } from '@/lib/client/api';

export type LeadKind = 'sell' | 'buy' | 'contact';
export interface Filters { type: string; road: string; town: string; budget: string; sort: string }
const EMPTY: Filters = { type: '', road: '', town: '', budget: '', sort: 'new' };

interface SiteCtx {
  lands: PublicLand[];
  filters: Filters;
  /** Change filters (animated with a View Transition). */
  setFilters: (patch: Partial<Filters>) => void;
  /** Show the full list with these filters: on this page if it is here, otherwise on the Buy land page. */
  showListings: (f: Partial<Filters>) => void;
  tab: LeadKind;
  setTab: (k: LeadKind) => void;
}

const Ctx = createContext<SiteCtx | null>(null);
export const useSite = () => useContext(Ctx);
export const useSiteStrict = () => { const c = useContext(Ctx); if (!c) throw new Error('SiteProvider missing'); return c; };

/** Bare land comes first: that is what most visitors look for. */
const landFirst = (list: PublicLand[]) => [...list].sort((a, b) => +(b.property_type === 'Land only') - +(a.property_type === 'Land only'));

export default function SiteProvider({ lands: all, initial, startTab = 'sell', children }: { lands: PublicLand[]; initial?: Partial<Filters>; startTab?: LeadKind; children: ReactNode }) {
  const lands = useMemo(() => landFirst(all), [all]);
  const [filters, setF] = useState<Filters>({ ...EMPTY, ...initial });
  const [tab, setTab] = useState<LeadKind>(startTab);
  const router = useRouter();

  const setFilters = useCallback((patch: Partial<Filters>) => {
    withTransition(() => flushSync(() => setF((f) => ({ ...f, ...patch }))));
  }, []);
  const showListings = useCallback((f: Partial<Filters>) => {
    if (!document.getElementById('lands')) { router.push('/buy?' + new URLSearchParams(Object.entries(f).filter(([, v]) => v) as [string, string][])); return; }
    setF((cur) => ({ ...EMPTY, sort: cur.sort, ...f }));
    requestAnimationFrame(() => { const el = document.getElementById('lands'); if (el) glideTo(el); });
  }, [router]);

  const value = useMemo(() => ({ lands, filters, setFilters, showListings, tab, setTab }), [lands, filters, setFilters, showListings, tab]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function filterLands(lands: PublicLand[], f: Filters): PublicLand[] {
  let list = lands.filter((l) => (!f.type || l.property_type === f.type)
    && (!f.road || l.road === f.road)
    && (!f.town || `${l.town} ${l.city}`.toLowerCase().includes(f.town.toLowerCase()))
    && (!f.budget || (l.total_price != null && l.total_price <= +f.budget)));
  const by: Record<string, (a: PublicLand, b: PublicLand) => number> = {
    low: (a, b) => (a.total_price ?? 9e15) - (b.total_price ?? 9e15),
    high: (a, b) => (b.total_price ?? -1) - (a.total_price ?? -1),
    size: (a, b) => (b.perches || 0) - (a.perches || 0),
  };
  if (by[f.sort]) list = [...list].sort(by[f.sort]);
  return list;
}
