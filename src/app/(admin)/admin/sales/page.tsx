'use client';
import Link from 'next/link';
import { useState } from 'react';
import { fmtDate, money, titleCase, todayLK } from '@/lib/util';
import type { Deal, Offer } from '@/lib/types';
import { Topbar } from '@/components/admin/Shell';
import { overdue, paid } from '@/components/admin/SalePanel';
import { useApi } from '@/components/staff/Staff';
import { Empty, Skeleton } from '@/components/staff/bits';

type Tab = 'sales' | 'offers' | 'payments';
const saleOf = (id: number) => `/admin/lands/${id}?tab=sale`;

export default function SalesPage() {
  const { data: deals, error } = useApi<Deal[]>('/api/deals');
  const { data: offers, error: offersError } = useApi<Offer[]>('/api/offers');
  const [tab, setTab] = useState<Tab>('sales');
  const month = todayLK().slice(0, 7);
  if (error || offersError) return <><Topbar title="Sales" /><div className="content"><Empty card title="Could not load this page">{error || offersError}</Empty></div></>;
  if (!deals || !offers) return <><Topbar title="Sales" /><div className="content"><Skeleton /></div></>;
  const now = deals.filter((d) => d.sale_date.startsWith(month)), sum = (l: Deal[], f: (d: Deal) => number | null) => l.reduce((s, d) => s + (f(d) || 0), 0);
  const waiting = deals.flatMap((d) => d.installments.filter((p) => !p.paid_date).map((p) => ({ ...p, d }))).sort((a, b) => a.due_date.localeCompare(b.due_date));
  const late = deals.flatMap(overdue);
  return (
    <>
      <Topbar title="Sales" note="Sold lands, open offers and payments still to come." />
      <div className="content home">
        <div className="card figures four">
          <div className="figure"><small>Sales this month</small><b>{now.length}</b></div><div className="figure"><small>Sold value this month</small><b>{money(sum(now, (d) => d.final_price))}</b></div>
          <div className="figure"><small>Commission this month</small><b>{money(sum(now, (d) => d.commission))}</b></div><div className={`figure${late.length ? ' late' : ''}`}><small>Overdue payments</small><b>{late.length ? money(late.reduce((s, p) => s + p.amount, 0)) : 'None'}</b></div>
        </div>
        <div className="quick" style={{ margin: 0 }}>{([['sales', 'Sales', deals.length], ['offers', 'Open offers', offers.length], ['payments', 'Payments to come', waiting.length]] as [Tab, string, number][]).map(([k, t, n]) => <button key={k} className={`chip${tab === k ? ' on' : ''}`} aria-pressed={tab === k} onClick={() => setTab(k)}>{t} {n}</button>)}</div>
        <div className="card">
          {tab === 'sales' && (deals.length ? <table className="data stack"><thead><tr><th>Land</th><th>Buyer</th><th>Date</th><th>Final price</th><th>Commission</th><th>Paid</th><th>Sold by</th></tr></thead>
            <tbody>{deals.map((d) => <tr key={d.id}><td data-label="Land"><Link href={saleOf(d.land_id)}><b>{d.land_code}</b> {titleCase(d.town)}</Link></td><td data-label="Buyer">{d.buyer_name}</td><td data-label="Date" className="nowrap">{fmtDate(d.sale_date)}</td><td data-label="Final price" className="mono nowrap"><b>{money(d.final_price)}</b></td><td data-label="Commission" className="mono nowrap">{d.commission == null ? 'Not saved yet' : money(d.commission)}</td>
              <td data-label="Paid"><span className={`pill${overdue(d).length ? ' warn' : paid(d) >= d.final_price ? ' ok' : ''}`}>{Math.round((paid(d) / d.final_price) * 100)}%{overdue(d).length ? ', overdue' : ''}</span></td><td data-label="Sold by">{d.sold_by_name || 'Nobody chosen'}</td></tr>)}</tbody></table>
            : <Empty title="No sales saved yet">Open a land, then “Offers & sale”, to save its final price and your commission.</Empty>)}
          {tab === 'offers' && (offers.length ? <table className="data stack"><thead><tr><th>Land</th><th>Buyer</th><th>Offer</th><th>Advance</th><th>Status</th><th>Date</th></tr></thead>
            <tbody>{offers.map((o) => <tr key={o.id}><td data-label="Land"><Link href={saleOf(o.land_id)}><b>{o.land_code}</b> {titleCase(o.town)}</Link></td><td data-label="Buyer">{o.buyer_name}</td><td data-label="Offer" className="mono"><b>{money(o.amount)}</b></td><td data-label="Advance" className="mono">{o.advance ? money(o.advance) : 'None'}</td><td data-label="Status">{o.status}</td><td data-label="Date" className="nowrap">{fmtDate(o.created_at)}</td></tr>)}</tbody></table>
            : <Empty title="No open offers" />)}
          {tab === 'payments' && (waiting.length ? <table className="data stack"><thead><tr><th>Due</th><th>Amount</th><th>Buyer</th><th>Land</th></tr></thead>
            <tbody>{waiting.map((p) => <tr key={p.id} className={p.due_date < todayLK() ? 'late' : ''}><td data-label="Due" className="nowrap">{fmtDate(p.due_date)}{p.due_date < todayLK() && <> <span className="pill warn">Overdue</span></>}</td><td data-label="Amount" className="mono"><b>{money(p.amount, false)}</b></td><td data-label="Buyer">{p.d.buyer_name}</td><td data-label="Land"><Link href={saleOf(p.d.land_id)}><b>{p.d.land_code}</b> {titleCase(p.d.town)}</Link></td></tr>)}</tbody></table>
            : <Empty title="No payments to come" />)}
        </div>
      </div>
    </>
  );
}
