'use client';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import type { PublicLand } from '@/lib/types';
import { glideTo } from './SmoothScroll';
import { withTransition } from '@/lib/client/api';

export type LeadKind = 'sell' | 'buy' | 'contact';
export interface Filters { type: string; road: string; town: string; budget: string; sort: string }
const EMPTY: Filters = { type: '', road: '', town: '', budget: '', sort: 'new' };

export interface Draft { area: string; perches: string }

interface SiteCtx {
  lands: PublicLand[];
  filters: Filters;
  /** Change filters (animated with a View Transition). */
  setFilters: (patch: Partial<Filters>) => void;
  /** Replace filters and scroll to the listings section. */
  showListings: (f: Partial<Filters>) => void;
  /** What an owner already typed in the first screen, for the form at the bottom. */
  draft: Draft;
  startSelling: (d: Draft) => void;
  tab: LeadKind;
  setTab: (k: LeadKind) => void;
}

const Ctx = createContext<SiteCtx | null>(null);
export const useSite = () => useContext(Ctx);
export const useSiteStrict = () => { const c = useContext(Ctx); if (!c) throw new Error('SiteProvider missing'); return c; };

/** Bare land comes first: that is what most visitors look for. */
const landFirst = (list: PublicLand[]) => [...list].sort((a, b) => +(b.property_type === 'Land only') - +(a.property_type === 'Land only'));

export default function SiteProvider({ lands: all, children }: { lands: PublicLand[]; children: ReactNode }) {
  const lands = useMemo(() => landFirst(all), [all]);
  const [filters, setF] = useState<Filters>(EMPTY);
  const [tab, setTab] = useState<LeadKind>('sell');
  const [draft, setDraft] = useState<Draft>({ area: '', perches: '' });

  const setFilters = useCallback((patch: Partial<Filters>) => {
    withTransition(() => flushSync(() => setF((f) => ({ ...f, ...patch }))));
  }, []);
  const showListings = useCallback((f: Partial<Filters>) => {
    setF((cur) => ({ ...EMPTY, sort: cur.sort, ...f }));
    requestAnimationFrame(() => { const el = document.getElementById('listings'); if (el) glideTo(el); });
  }, []);

  const startSelling = useCallback((d: Draft) => {
    setDraft(d); setTab('sell');
    requestAnimationFrame(() => { const el = document.getElementById('contact'); if (el) glideTo(el); });
  }, []);

  const value = useMemo(() => ({ lands, filters, setFilters, showListings, draft, startSelling, tab, setTab }), [lands, filters, setFilters, showListings, draft, startSelling, tab]);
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
