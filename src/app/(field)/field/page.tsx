'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { fmtDate, money, sizeLabel, titleCase, todayLK } from '@/lib/util';
import type { LandRow, Task, VisitFeedRow } from '@/lib/types';
import { ThemeButton } from '@/components/staff/ThemePick';
import Icon from '@/components/staff/Icon';
import { useApi, useStaff } from '@/components/staff/Staff';
import { FieldError, FieldSkeleton } from '@/components/field/FieldShell';
import { Empty } from '@/components/staff/bits';

const CHIPS: [string, string][] = [['all', 'All'], ['todo', 'Not visited'], ['mine', 'Visited by me'], ['nophoto', 'No photos'], ['nodeed', 'No deed photo'], ['new', 'New leads']];

export default function FieldHome() {
  const { me, logout } = useStaff();
  const { data: lands, error } = useApi<LandRow[]>('/api/lands');
  const [chip, setChip] = useState('all');
  const [q, setQ] = useState('');
  const { data: myVisits } = useApi<VisitFeedRow[]>(chip === 'mine' ? '/api/visits?mine=1' : null);
  const { data: tasks } = useApi<Task[]>('/api/tasks');
  const plan = (tasks || []).filter((t) => t.type === 'visit' && !t.done_at && t.land_id && t.user_id === me.id).slice(0, 6);
  const [hello, setHello] = useState('Hello');

  useEffect(() => {
    setChip(sessionStorage.getItem('hz.fchip') || 'all'); setQ(sessionStorage.getItem('hz.fq') || '');
    const h = new Date().getHours(); setHello(h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening');
  }, []);
  useEffect(() => { sessionStorage.setItem('hz.fchip', chip); sessionStorage.setItem('hz.fq', q); }, [chip, q]);

  const list = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const mine = new Set((myVisits || []).map((x) => x.land_id));
    return (lands || []).filter((l) => {
      if (['Sold', 'Dropped'].includes(l.status) && chip !== 'all') return false;
      if (chip === 'todo' && l.visit_count) return false;
      if (chip === 'nophoto' && l.photo_count) return false;
      if (chip === 'nodeed' && l.deed_count) return false;
      if (chip === 'new' && l.status !== 'New lead') return false;
      if (chip === 'mine' && !mine.has(l.id)) return false;
      if (!words.length) return true;
      const hay = [l.land_code, l.town, l.location, l.city, l.road_facing, l.owner_name, l.owner_phone].join(' ').toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  }, [lands, q, chip, myVisits]);

  return (
    <>
      <header className="f-head">
        <div className="row"><img src="/brand/horizon-mark.svg" alt="" width={36} height={36} style={{ borderRadius: 10 }} />
          <div style={{ flex: 1 }}><div className="hello">{hello}, {me.name.split(' ')[0]}</div><h1>Lands</h1></div>
          {me.role !== 'field' && <a className="icon-btn" href="/admin" title="Office system"><Icon name="dash" size={19} /></a>}
          <ThemeButton className="icon-btn" />
          <button className="icon-btn" title="Log out" onClick={logout}><Icon name="out" size={19} /></button></div>
        <label className="f-search"><Icon name="search" size={18} />
          <input type="search" placeholder={me.super ? 'Search ID, village, owner, phone…' : 'Search ID, village, road…'} value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" /></label>
      </header>
      <div className="f-chips">{CHIPS.map(([k, t]) => <button key={k} className={`chip${chip === k ? ' on' : ''}`} onClick={() => setChip(k)}>{t}</button>)}</div>
      {plan.length > 0 && <section className="f-plan"><h2>Your planned visits</h2>{plan.map((t) => <Link key={t.id} href={`/field/land?id=${t.land_id}`}><Icon name="cal" size={18} /><span><b>{t.land_code}, {titleCase(t.town || t.location || '')}</b>{t.note && <small>{t.note}</small>}</span><em className={t.due_date < todayLK() ? 'late' : ''}>{t.due_date === todayLK() ? 'Today' : fmtDate(t.due_date)}{t.due_time ? `, ${t.due_time}` : ''}</em></Link>)}</section>}
      {error ? <FieldError msg={error} /> : !lands ? <FieldSkeleton /> : (
        <div className="f-list">
          {list.length ? list.map((l, i) => (
            <Link key={l.id} className="f-card fade-in" style={{ animationDelay: `${Math.min(i, 12) * 30}ms` }} href={`/field/land?id=${l.id}`}>
              {l.cover_id ? <img className="ph" src={`/media/${l.cover_id}?w=480`} alt="" loading="lazy" /> : <div className="ph"><Icon name="land" size={30} /></div>}
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><b>{titleCase(l.town || l.location || 'Unknown')}</b><span className="code">{l.land_code}</span></div>
                <div className="line">{[l.road_facing || '', l.total_perches ? sizeLabel(l.total_perches) : '', l.total_price ? money(l.total_price) : ''].filter(Boolean).join(', ')}</div>
                <div className="chipsline">
                  {l.visit_count ? <span className="tiny done"><Icon name="check" size={11} sw={3} /> {l.visit_count} visit{l.visit_count > 1 ? 's' : ''}</span> : <span className="tiny go">To visit</span>}
                  <span className="tiny"><Icon name="visit" size={12} /> {l.photo_count} photo{l.photo_count === 1 ? '' : 's'}</span><span className="tiny"><Icon name="deed" size={12} /> {l.deed_count} deed</span>
                </div>
              </div>
            </Link>
          )) : <Empty title="No lands found">{q ? 'Try another search.' : 'Add a new land with the + button.'}</Empty>}
        </div>
      )}
    </>
  );
}
