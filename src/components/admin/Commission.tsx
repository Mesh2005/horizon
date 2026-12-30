'use client';
// What each person sold in a chosen time, and the commission of those sales.
import { useState } from 'react';
import { addMonths, money, todayLK } from '@/lib/util';
import type { Deal } from '@/lib/types';
import { useApi } from '@/components/staff/Staff';
import { Skeleton } from '@/components/staff/bits';

export default function Commission() {
  const { data } = useApi<Deal[]>('/api/deals');
  const [when, setWhen] = useState<'month' | 'last' | 'year' | 'all'>('month');
  const month = todayLK().slice(0, 7), last = addMonths(`${month}-01`, -1).slice(0, 7);
  const start = { month, last, year: month.slice(0, 4), all: '' }[when], deals = (data || []).filter((d) => d.sale_date.startsWith(start));
  const by = new Map<string, { name: string; n: number; value: number; commission: number; open: number }>();
  for (const d of deals) {
    const key = String(d.sold_by ?? 0), r = by.get(key) ?? { name: d.sold_by_name ?? 'Nobody chosen', n: 0, value: 0, commission: 0, open: 0 };
    r.n++; r.value += d.final_price; r.commission += d.commission ?? 0; if (d.commission == null) r.open++;
    by.set(key, r);
  }
  const rows = [...by.values()].sort((a, b) => b.commission - a.commission || b.value - a.value), sum = (k: 'n' | 'value' | 'commission') => rows.reduce((s, r) => s + r[k], 0), open = rows.reduce((s, r) => s + r.open, 0);
  return (
    <section className="card"><div className="card-top table-title"><h3>Commission for each person</h3>
      <select className="input mini" aria-label="Time" value={when} onChange={(e) => setWhen(e.target.value as typeof when)}><option value="month">This month</option><option value="last">Last month</option><option value="year">This year</option><option value="all">All time</option></select></div>
      {!data ? <Skeleton /> : rows.length ? <><table className="data stack plain"><thead><tr><th>Sold by</th><th>Sales</th><th>Sold value</th><th>Commission</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.name}><td data-label="Sold by"><b>{r.name}</b></td><td data-label="Sales">{r.n}</td><td data-label="Sold value" className="mono">{money(r.value, false)}</td><td data-label="Commission" className="mono"><b>{money(r.commission, false)}</b></td></tr>)}
          {rows.length > 1 && <tr className="total"><td data-label="Sold by"><b>Together</b></td><td data-label="Sales">{sum('n')}</td><td data-label="Sold value" className="mono">{money(sum('value'), false)}</td><td data-label="Commission" className="mono"><b>{money(sum('commission'), false)}</b></td></tr>}</tbody></table>
        {open > 0 && <p className="note table-note">{open} sale{open === 1 ? ' has' : 's have'} no commission saved yet, so the real total is higher.</p>}</>
        : <p className="muted table-note">No sales in this time.</p>}
    </section>
  );
}
