'use client';
// Top of the dashboard: who to call, where to go, what is new and how the month is going.
import Link from 'next/link';
import { useState } from 'react';
import { ago, money, titleCase, todayLK } from '@/lib/util';
import type { Alerts, Deal, StaffProgress, Task } from '@/lib/types';
import { useApi, useStaff } from '@/components/staff/Staff';
import { DoneModal, TaskLine, TaskModal } from './Tasks';
import Icon from '@/components/staff/Icon';
import Goal from './Goal';

const KIND = { sell: 'Wants to sell', buy: 'Looking for land', listing: 'Asked about a land', contact: 'Question' };

export default function Today() {
  const { me } = useStaff();
  const { data: tasks } = useApi<Task[]>('/api/tasks');
  const { data: alerts } = useApi<Alerts>('/api/alerts');
  const { data: deals } = useApi<Deal[]>('/api/deals');
  const { data: progress } = useApi<StaffProgress[]>('/api/progress');
  const [done, setDone] = useState<Task | null>(null);
  const [add, setAdd] = useState<'call' | 'visit' | null>(null);
  const today = todayLK(), month = today.slice(0, 7);
  const due = (tasks || []).filter((t) => !t.done_at && t.due_date <= today);
  const calls = due.filter((t) => t.type === 'call' && (t.user_id === me.id || !t.user_id)), visits = due.filter((t) => t.type === 'visit');
  const sold = (deals || []).filter((d) => d.sale_date.startsWith(month)), mine = progress?.find((p) => p.user_id === me.id);
  const late = (deals || []).flatMap((d) => d.installments.filter((p) => !p.paid_date && p.due_date < today));
  const news = alerts?.news || [];
  return (
    <div className="today">
      <section className="card card-pad"><div className="card-top"><h3>Calls to make{calls.length > 0 && <span className="n">{calls.length}</span>}</h3><button className="btn btn-line btn-sm" onClick={() => setAdd('call')}><Icon name="plus" size={14} />Add</button></div>
        {calls.slice(0, 4).map((t) => <TaskLine key={t.id} t={t} onDone={setDone} showDay={false} />)}
        {tasks && !calls.length && <p className="muted none">No calls for today.</p>}
        {calls.length > 4 && <Link className="more" href="/admin/follow-ups">See all {calls.length} calls</Link>}</section>
      <section className="card card-pad"><div className="card-top"><h3>Visits today{visits.length > 0 && <span className="n">{visits.length}</span>}</h3><button className="btn btn-line btn-sm" onClick={() => setAdd('visit')}><Icon name="plus" size={14} />Plan</button></div>
        {visits.slice(0, 4).map((t) => <TaskLine key={t.id} t={t} onDone={setDone} showDay={false} />)}
        {tasks && !visits.length && <p className="muted none">No visits planned for today.</p>}
        {visits.length > 4 && <Link className="more" href="/admin/visits">See all {visits.length} visits</Link>}</section>
      <section className="card card-pad"><div className="card-top"><h3>New inquiries{!!alerts?.inquiries && <span className="n">{alerts.inquiries}</span>}</h3><Link className="btn btn-line btn-sm" href="/admin/inquiries">Open</Link></div>
        {news.slice(0, 4).map((i) => <Link key={i.id} className="news-line" href="/admin/inquiries"><span><b>{i.name || 'Land owner'}</b><small>{[KIND[i.kind], i.land_code || titleCase(i.area || '')].filter(Boolean).join(', ')}</small></span><small>{ago(i.created_at)}</small></Link>)}
        {alerts && !news.length && <p className="muted none">Nothing new from the website.</p>}</section>
      <section className="card card-pad month"><div className="card-top"><h3>This month</h3><Link className="btn btn-line btn-sm" href="/admin/sales">Sales</Link></div>
        <dl className="sums"><div><dt>Sold</dt><dd>{sold.length}</dd></div><div><dt>Value</dt><dd>{money(sold.reduce((s, d) => s + d.final_price, 0))}</dd></div><div><dt>Commission</dt><dd>{money(sold.reduce((s, d) => s + (d.commission || 0), 0))}</dd></div></dl>
        {late.length > 0 && <Link className="overdue" href="/admin/sales">{late.length} payment{late.length === 1 ? ' is' : 's are'} overdue</Link>}
        {mine && <div className="my-goals"><span><small>My calls</small><Goal n={mine.calls} of={mine.target_calls} /></span><span><small>My visits</small><Goal n={mine.visits} of={mine.target_visits} /></span><span><small>My sales</small><Goal n={mine.sales} of={mine.target_sales} /></span></div>}</section>
      <DoneModal task={done} onClose={() => setDone(null)} /><TaskModal open={!!add} type={add ?? 'call'} date={add === 'visit' ? today : undefined} onClose={() => setAdd(null)} />
    </div>
  );
}
