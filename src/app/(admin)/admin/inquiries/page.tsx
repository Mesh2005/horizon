'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { amend, api } from '@/lib/client/api';
import { ago, money, waLink } from '@/lib/util';
import type { Inquiry } from '@/lib/types';
import { Topbar } from '@/components/admin/Shell';
import { FollowUp } from '@/components/admin/Tasks';
import Icon from '@/components/staff/Icon';
import { useFeedback } from '@/components/staff/Feedback';
import { useApi, useStaff } from '@/components/staff/Staff';
import { Empty, Skeleton, TelLinks, v } from '@/components/staff/bits';

const KIND: Record<Inquiry['kind'], [string, string]> = {
  sell: ['Wants to sell', 'st-listed'], buy: ['Looking for land', 'st-called'], listing: ['Asked about a listing', 'st-negotiating'], contact: ['Question', 'st-new-lead'],
};
const TABS = ['New', 'Contacted', 'Converted', 'Closed', 'All'];

export default function InquiriesPage() {
  const { data, error } = useApi<Inquiry[]>('/api/inquiries');
  const { refresh } = useStaff();
  const { toast } = useFeedback();
  const router = useRouter();
  const all = data || [];
  const [show, setShow] = useState('New');
  useEffect(() => { const s = new URLSearchParams(location.search).get('show'); if (s && TABS.includes(s)) setShow(s); }, []);

  const setStatus = async (i: Inquiry, status: string) => {
    const mark = (st: string) => amend<Inquiry[]>('/api/inquiries', (l) => l.map((x) => (x.id === i.id ? { ...x, status: st } : x)));
    mark(status);
    try { await api(`/api/inquiries/${i.id}`, { method: 'PATCH', body: { status } }); } catch (err) { mark(i.status); toast((err as Error).message, 'err'); }
    refresh();
  };
  const convert = async (i: Inquiry) => {
    try {
      const r = await api<{ land_id?: number; buyer_id?: number }>(`/api/inquiries/${i.id}/convert`, { method: 'POST' });
      toast(r.land_id ? 'Added as a new land lead' : 'Added as a buyer'); refresh();
      router.push(r.land_id ? `/admin/lands/${r.land_id}` : `/admin/buyers/${r.buyer_id}`);
    } catch (err) { toast((err as Error).message, 'err'); }
  };

  const list = show === 'All' ? all : all.filter((i) => i.status === show);
  return (
    <>
      <Topbar title="Website inquiries" note="People who filled in a form on the website." />
      <div className="content">
        {error ? <Empty card title="Could not load this page">{error}</Empty> : !data ? <Skeleton /> : <>
          <div className="quick">{TABS.map((s) => <button key={s} className={`chip${s === show ? ' on' : ''}`} onClick={() => setShow(s)}>{s} <span className="n">{s === 'All' ? all.length : all.filter((i) => i.status === s).length}</span></button>)}</div>
          <div style={{ display: 'grid', gap: 12 }} className="stagger">
            {list.length ? list.map((i, n) => (
              <div key={i.id} className="card card-pad" style={v({ '--i': n })}>
                <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                  <div style={{ flex: 1, minWidth: 240 }}>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><b style={{ fontSize: '1.05rem' }}>{i.name || 'Land owner'}</b>
                      <span className={`pill ${KIND[i.kind][1]}`}>{KIND[i.kind][0]}</span><span className="small muted">{ago(i.created_at)}</span></div>
                    <div style={{ marginTop: 4 }}>{i.phone ? <TelLinks phone={i.phone} /> : <span className="small muted">Only the super admin sees the name and phone</span>}{i.email && <>, <a href={`mailto:${i.email}`}>{i.email}</a></>}</div>
                    <div className="small" style={{ marginTop: 8, display: 'flex', gap: 14, flexWrap: 'wrap', color: 'var(--ink-2)' }}>
                      {i.land_code && <span>Listing: <b>{i.land_code}</b></span>}{i.area && <span>Area: <b>{i.area}</b></span>}
                      {i.property_type && <span>Type: <b>{i.property_type}</b></span>}{i.perches ? <span>Size: <b>{i.perches} perches</b></span> : null}
                      {i.price ? <span>Asking: <b>{money(i.price)}</b></span> : null}{i.budget_max ? <span>Budget: <b>{money(i.budget_max)}</b></span> : null}
                    </div>
                    {i.message && <p style={{ margin: '8px 0 0', whiteSpace: 'pre-line' }}>{i.message}</p>}
                    {i.converted_land_id && <p className="small" style={{ margin: '8px 0 0' }}>→ Added as land <Link href={`/admin/lands/${i.converted_land_id}`}>{i.converted_land_code}</Link></p>}
                    {i.converted_buyer_id && <p className="small" style={{ margin: '8px 0 0' }}>→ Added as <Link href={`/admin/buyers/${i.converted_buyer_id}`}>buyer</Link></p>}
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {!i.converted_land_id && !i.converted_buyer_id && i.kind !== 'contact' && <button className="btn btn-primary btn-sm" onClick={() => convert(i)}>{i.kind === 'sell' ? 'Add as land' : 'Add as buyer'}</button>}
                    {i.status !== 'Closed' && <FollowUp small about={{ inquiry_id: i.id, label: i.name || 'the land owner' }} />}
                    {i.phone && waLink(i.phone) && <a className="btn btn-line btn-sm wa" href={waLink(i.phone)!} target="_blank" rel="noopener"><Icon name="wa" size={15} />WhatsApp</a>}
                    {i.status === 'New' && <button className="btn btn-line btn-sm" onClick={() => setStatus(i, 'Contacted')}>Mark contacted</button>}
                    {i.status !== 'Closed' ? <button className="btn btn-ghost btn-sm" onClick={() => setStatus(i, 'Closed')}>Close</button>
                      : <button className="btn btn-ghost btn-sm" onClick={() => setStatus(i, 'New')}>Reopen</button>}
                  </div>
                </div>
              </div>
            )) : <Empty card title="Nothing here">Forms sent from the public website appear here.</Empty>}
          </div>
        </>}
      </div>
    </>
  );
}
