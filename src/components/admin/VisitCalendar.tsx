'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { addDays, addMonths, fmtDate, todayLK } from '@/lib/util';
import type { Task, VisitFeedRow } from '@/lib/types';
import Icon from '@/components/staff/Icon';
import { useApi } from '@/components/staff/Staff';
import { DoneModal, landLabel, TaskLine, TaskModal } from './Tasks';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Planned and finished visits of a month. Choosing a day shows its visits below. */
export default function VisitCalendar({ visits }: { visits: VisitFeedRow[] }) {
  const { data: tasks } = useApi<Task[]>('/api/tasks');
  const { data: staff } = useApi<{ id: number; name: string }[]>('/api/staff');
  const today = todayLK();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [who, setWho] = useState(0);
  const [day, setDay] = useState(today);
  const [plan, setPlan] = useState(false);
  const [edit, setEdit] = useState<Task | undefined>();
  const [done, setDone] = useState<Task | null>(null);
  const planned = useMemo(() => (tasks || []).filter((t) => t.type === 'visit' && !t.done_at && (!who || t.user_id === who)), [tasks, who]);
  const made = useMemo(() => visits.filter((x) => !who || x.user_id === who), [visits, who]);
  const first = month + '-01', start = addDays(first, -((new Date(first).getUTCDay() + 6) % 7));
  const cells = Array.from({ length: 42 }, (_, i) => addDays(start, i)), weeks = cells[35].startsWith(month) ? 42 : 35;
  const go = (n: number) => { const m = addMonths(first, n).slice(0, 7); setMonth(m); setDay(today.startsWith(m) ? today : m + '-01'); };
  const p = planned.filter((t) => t.due_date === day), d = made.filter((x) => x.visit_date === day);
  return (
    <div className="cal-wrap">
      <section className="card cal">
        <header><button className="icon-btn" aria-label="Month before" onClick={() => go(-1)}><Icon name="back" /></button>
          <h2>{new Date(first + 'T00:00:00').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</h2><button className="icon-btn next" aria-label="Next month" onClick={() => go(1)}><Icon name="back" /></button>
          <select className="input mini" aria-label="Staff member" value={who} onChange={(e) => setWho(Number(e.target.value))}><option value={0}>Everyone</option>{(staff || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></header>
        <div className="cal-grid">{DAYS.map((x) => <span key={x} className="cal-head">{x}</span>)}
          {cells.slice(0, weeks).map((c) => {
            const a = planned.filter((t) => t.due_date === c), b = made.filter((x) => x.visit_date === c), late = c < today && a.length > 0;
            return <button key={c} className={`cal-day${c.startsWith(month) ? '' : ' out'}${c === today ? ' today' : ''}`} aria-pressed={c === day} aria-label={`${fmtDate(c)}: ${a.length} planned, ${b.length} done`} onClick={() => setDay(c)}>
              <b>{Number(c.slice(8))}</b><span className="cal-items">{a.slice(0, 2).map((t) => <i key={'t' + t.id} className={late ? 'late' : 'plan'}>{t.due_time ? t.due_time + ' ' : ''}{landLabel(t)}</i>)}{b.slice(0, Math.max(0, 3 - Math.min(2, a.length))).map((x) => <i key={'v' + x.id}>{landLabel(x)}</i>)}</span>
              {a.length + b.length > 0 && <span className="cal-count">{a.length > 0 && <em className={late ? 'late' : 'plan'}>{a.length}</em>}{b.length > 0 && <em>{b.length}</em>}</span>}</button>;
          })}</div>
        <p className="cal-key"><span><i className="plan" />Planned</span><span><i className="late" />Late</span><span><i />Done</span></p>
      </section>
      <section className="card card-pad"><div className="card-top"><h3>{day === today ? 'Today' : fmtDate(day)}</h3><button className="btn btn-primary btn-sm" onClick={() => setPlan(true)}><Icon name="plus" size={15} />Plan a visit</button></div>
        {p.map((t) => <TaskLine key={t.id} t={t} onDone={setDone} onEdit={setEdit} showDay={false} />)}
        {d.map((x) => <div key={x.id} className="task"><span className="task-kind done"><Icon name="check" size={16} sw={2.6} /></span><div className="task-body"><b><Link href={`/admin/lands/${x.land_id}`}>{landLabel(x)}</Link></b><small>Visited by {x.user_name || 'someone'}</small>{x.notes && <p>{x.notes}</p>}</div></div>)}
        {!p.length && !d.length && <p className="muted" style={{ margin: 0 }}>No visits on this day.</p>}
      </section>
      <TaskModal open={plan} type="visit" date={day < today ? today : day} onClose={() => setPlan(false)} /><TaskModal open={!!edit} task={edit} onClose={() => setEdit(undefined)} /><DoneModal task={done} onClose={() => setDone(null)} />
    </div>
  );
}
