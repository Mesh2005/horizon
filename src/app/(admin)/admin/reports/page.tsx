'use client';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { api } from '@/lib/client/api';
import { addMonths, money, titleCase, todayLK } from '@/lib/util';
import type { Report, StaffProgress } from '@/lib/types';
import { Topbar } from '@/components/admin/Shell';
import Modal, { ModalHead } from '@/components/staff/Modal';
import { useFeedback } from '@/components/staff/Feedback';
import { useApi, useStaff } from '@/components/staff/Staff';
import { Empty, Skeleton } from '@/components/staff/bits';
import Commission from '@/components/admin/Commission';
import Goal from '@/components/admin/Goal';

const monthName = (m: string, long = false) => new Date(m + '-01T00:00:00').toLocaleDateString('en-GB', long ? { month: 'long', year: 'numeric' } : { month: 'short' });
const pct = (a: number, b: number) => (a && b ? `(${Math.round((a / b) * 100)}%)` : '');

export default function ReportsPage() {
  const { data: r, error } = useApi<Report>('/api/report');
  const now = todayLK().slice(0, 7);
  const [month, setMonth] = useState(now);
  const { data: staff } = useApi<StaffProgress[]>(month === now ? '/api/progress' : `/api/progress?month=${month}`);
  const [edit, setEdit] = useState<StaffProgress | null>(null);
  if (error) return <><Topbar title="Reports & targets" /><div className="content"><Empty card title="Could not load this page">{error}</Empty></div></>;
  if (!r) return <><Topbar title="Reports & targets" /><div className="content"><Skeleton /></div></>;
  const most = Math.max(1, ...r.months.map((m) => m.value)), total = r.months.reduce((s, m) => ({ n: s.n + m.sales, v: s.v + m.value, c: s.c + m.commission }), { n: 0, v: 0, c: 0 });
  return (
    <>
      <Topbar title="Reports & targets" note="How the team, sales and advertising are doing." />
      <div className="content home">
        <section className="card card-pad"><div className="card-top"><h3>Staff targets</h3>
          <select className="input mini" aria-label="Month" value={month} onChange={(e) => setMonth(e.target.value)}>{Array.from({ length: 6 }, (_, i) => addMonths(now + '-01', -i).slice(0, 7)).map((m) => <option key={m} value={m}>{monthName(m, true)}</option>)}</select></div>
          {!staff ? <Skeleton /> : <table className="data stack plain"><thead><tr><th>Name</th><th>Calls</th><th>Visits</th><th>Sales</th><th /></tr></thead><tbody>{staff.map((s) => <tr key={s.user_id}><td data-label="Name"><b>{s.name}</b></td>
            <td data-label="Calls"><Goal n={s.calls} of={s.target_calls} /></td><td data-label="Visits"><Goal n={s.visits} of={s.target_visits} /></td><td data-label="Sales"><Goal n={s.sales} of={s.target_sales} /></td><td><button className="btn btn-line btn-sm" onClick={() => setEdit(s)}>{s.target_calls || s.target_visits || s.target_sales ? 'Change target' : 'Set target'}</button></td></tr>)}</tbody></table>}
        </section>
        <Commission />
        <section className="card card-pad"><h3>Sales in the last 12 months</h3>
          {total.n ? <><p className="muted" style={{ marginTop: -8 }}>{total.n} sale{total.n === 1 ? '' : 's'}, {money(total.v)} in total, {money(total.c)} commission. The bars show the sold value of each month in rupees.</p>
            <div className="columns">{r.months.map((m) => <div key={m.month} title={`${monthName(m.month, true)}: ${m.sales} sold, ${money(m.value)}, commission ${money(m.commission)}`}><b>{m.sales ? money(m.value).replace('Rs. ', '') : ''}</b><i style={{ height: `${(m.value / most) * 100}%` }} /><small>{monthName(m.month)}</small></div>)}</div></>
            : <p className="muted" style={{ margin: 0 }}>No sales saved yet. They appear here when you save a sale on a land.</p>}
        </section>
        <section className="card"><h3 className="table-title">Where lands and buyers come from</h3>
          <table className="data stack plain"><thead><tr><th>Source</th><th>Lands</th><th>On website</th><th>Lands sold</th><th>Buyers</th><th>Bought</th></tr></thead><tbody>{r.sources.map((s) => <tr key={s.source}><td data-label="Source"><b>{s.source}</b></td><td data-label="Lands">{s.lands}</td><td data-label="On website">{s.listed}</td><td data-label="Lands sold">{s.sold} <span className="muted">{pct(s.sold, s.lands)}</span></td><td data-label="Buyers">{s.buyers}</td><td data-label="Bought">{s.bought} <span className="muted">{pct(s.bought, s.buyers)}</span></td></tr>)}</tbody></table>
        </section>
        <section className="card"><h3 className="table-title">Interest on the website</h3>
          {r.lands.length ? <table className="data stack plain"><thead><tr><th>Land</th><th>Views, last 30 days</th><th>Views, all time</th><th>Inquiries</th></tr></thead><tbody>{r.lands.map((l) => <tr key={l.id}><td data-label="Land"><Link href={`/admin/lands/${l.id}`}><b>{l.land_code}</b> {titleCase(l.town)}</Link></td><td data-label="Last 30 days">{l.month}</td><td data-label="All time">{l.views}</td><td data-label="Inquiries">{l.inquiries}</td></tr>)}</tbody></table>
            : <Empty title="No lands on the website yet">Publish a land, and its views are counted here.</Empty>}
        </section>
      </div>
      <Modal open={!!edit} onClose={() => setEdit(null)} size="narrow">{edit && <TargetForm s={edit} onClose={() => setEdit(null)} />}</Modal>
    </>
  );
}

function TargetForm({ s, onClose }: { s: StaffProgress; onClose: () => void }) {
  const { refresh } = useStaff();
  const { toast } = useFeedback();
  const submit = async (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); try { await api('/api/targets', { method: 'PUT', body: { ...Object.fromEntries(new FormData(e.currentTarget)), user_id: s.user_id } }); toast('Target saved'); refresh(); onClose(); } catch (err) { toast((err as Error).message, 'err'); } };
  return <form onSubmit={submit}><ModalHead title={`Monthly target for ${s.name}`} onClose={onClose} /><div className="modal-body"><div className="grid-3">
    {([['calls', 'Calls', s.target_calls], ['visits', 'Visits', s.target_visits], ['sales', 'Sales', s.target_sales]] as const).map(([k, t, n]) => <div key={k} className="field"><label htmlFor={`g-${k}`}>{t}</label><input id={`g-${k}`} name={k} type="number" min={0} max={9999} defaultValue={n} /></div>)}</div>
    <p className="small muted">The same target counts for every month. Calls are the follow-ups marked as done.</p></div>
    <div className="modal-foot"><button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-primary">Save</button></div></form>;
}
