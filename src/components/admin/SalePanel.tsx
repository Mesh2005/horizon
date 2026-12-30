'use client';
// Offers for a land, its sale, and the payments that are still to come.
import { useState, type FormEvent } from 'react';
import { api } from '@/lib/client/api';
import { fmtDate, money, parseLKR, todayLK } from '@/lib/util';
import type { Deal, Installment, LandDetail, Offer } from '@/lib/types';
import Icon from '@/components/staff/Icon';
import Modal, { ModalHead } from '@/components/staff/Modal';
import { useFeedback } from '@/components/staff/Feedback';
import { useApi, useStaff } from '@/components/staff/Staff';
import { Empty, Skeleton } from '@/components/staff/bits';
import { BuyerPick, StaffPick } from './Tasks';

export const paid = (d: Deal) => (d.advance || 0) + d.installments.reduce((s, p) => s + (p.paid_date ? p.amount : 0), 0);
export const overdue = (d: Deal) => d.installments.filter((p) => !p.paid_date && p.due_date < todayLK());

export default function SalePanel({ land: l }: { land: LandDetail }) {
  const { data: offers, error } = useApi<Offer[]>(`/api/lands/${l.id}/offers`);
  const { data: sale } = useApi<{ deal: Deal | null }>(`/api/lands/${l.id}/deal`);
  const { me, refresh } = useStaff();
  const { toast, confirm } = useFeedback();
  const [form, setForm] = useState<'offer' | 'sale' | null>(null);
  const [from, setFrom] = useState<Offer | undefined>();
  const [advance, setAdvance] = useState<Offer | null>(null);
  if (error) return <Empty card title="Could not load this page">{error}</Empty>;
  if (!offers || !sale) return <Skeleton />;
  const d = sale.deal;
  const patch = async (o: Offer, body: object) => { await api(`/api/offers/${o.id}`, { method: 'PATCH', body }); toast('Saved'); refresh(); };
  const openSale = (o?: Offer) => { setFrom(o); setForm('sale'); };
  const delSale = async () => {
    if (!(await confirm('Delete this sale?', 'The final price, the commission and all payments of this sale go to the recycle bin for 30 days. The land goes back to Negotiating.', 'Delete sale', true))) return;
    await api(`/api/lands/${l.id}/deal`, { method: 'DELETE' }); toast('Sale deleted'); refresh();
  };
  return (
    <div className="two-col">
      <div className="card card-pad">
        <div className="card-top"><h3>Offers</h3><button className="btn btn-primary btn-sm" onClick={() => setForm('offer')}><Icon name="plus" size={15} />Add offer</button></div>
        {offers.length ? <ul className="rows">{offers.map((o) => (
          <li key={o.id} className={['Rejected', 'Withdrawn'].includes(o.status) ? 'off' : ''}>
            <div className="grow"><b>{o.buyer_name}</b><small>{fmtDate(o.created_at)}{o.created_by_name ? `, added by ${o.created_by_name}` : ''}</small>{o.note && <p>{o.note}</p>}
              {o.advance ? <span className="pill ok">Advance {money(o.advance)}, {fmtDate(o.advance_date)}</span> : null}</div>
            <div className="end"><b className="mono">{money(o.amount)}</b>{l.total_price ? <small>{o.amount === l.total_price ? 'Asking price' : `${Math.abs(Math.round((o.amount / l.total_price - 1) * 100))}% ${o.amount < l.total_price ? 'below' : 'above'} asking`}</small> : null}
              <select className="input mini" aria-label={`Status of the offer from ${o.buyer_name}`} value={o.status} onChange={(e) => patch(o, { status: e.target.value })}>{['Open', 'Accepted', 'Rejected', 'Withdrawn'].map((s) => <option key={s}>{s}</option>)}</select></div>
            {!d && !['Rejected', 'Withdrawn'].includes(o.status) && <div className="row-foot"><button className="btn btn-line btn-sm" onClick={() => setAdvance(o)}>{o.advance ? 'Change advance' : 'Record advance'}</button><button className="btn btn-line btn-sm" onClick={() => openSale(o)}>Sold to this buyer</button>{!!o.advance && <Paper land={l.id} what={`offer-${o.id}`}>Receipt</Paper>}<Paper land={l.id} what={`agreement-${o.id}`}>Agreement</Paper></div>}
          </li>))}</ul> : <Empty title="No offers yet">Add each offer here. When an advance is paid, the land is marked Reserved.</Empty>}
      </div>
      <div style={{ display: 'grid', gap: 16 }}>
        <div className="card card-pad">
          <div className="card-top"><h3>Sale</h3>{d && <button className="btn btn-line btn-sm" onClick={() => openSale()}><Icon name="edit" size={14} />Edit</button>}</div>
          {d ? <>
            <dl className="sums"><div><dt>Buyer</dt><dd>{d.buyer_name}</dd></div><div><dt>Sale date</dt><dd>{fmtDate(d.sale_date)}</dd></div><div><dt>Final price</dt><dd>{money(d.final_price, false)}</dd></div>
              <div><dt>Commission</dt><dd>{d.commission == null ? 'Not saved yet' : money(d.commission, false)}</dd></div><div><dt>Advance paid</dt><dd>{d.advance ? money(d.advance, false) : 'None'}</dd></div><div><dt>Sold by</dt><dd>{d.sold_by_name || 'Nobody chosen'}</dd></div></dl>
            {d.notes && <p className="small">{d.notes}</p>}
            {!!d.advance && <p><Paper land={l.id} what="sale">Receipt for the advance</Paper></p>}
            {me.role === 'admin' && <button className="btn btn-danger btn-sm" onClick={delSale}>Delete sale</button>}
          </> : <><p className="muted" style={{ marginTop: 0 }}>When the land is sold, save the final price and your commission here.</p><button className="btn btn-primary" onClick={() => openSale()}>Save the sale</button></>}
        </div>
        {d && <Plan deal={d} />}
      </div>
      <Modal open={form === 'offer'} onClose={() => setForm(null)}><OfferForm land={l} onClose={() => setForm(null)} /></Modal>
      <Modal open={form === 'sale'} onClose={() => setForm(null)}><SaleForm land={l} deal={d} offer={from} onClose={() => setForm(null)} /></Modal>
      <Modal open={!!advance} onClose={() => setAdvance(null)} size="narrow">{advance && <AdvanceForm offer={advance} onClose={() => setAdvance(null)} />}</Modal>
    </div>
  );
}

/** Opens a receipt or an agreement in its own tab, ready to print or save as a PDF. */
const Paper = ({ land, what, children }: { land: number; what: string; children: string }) => <a className="btn btn-line btn-sm" href={`/print?land=${land}&what=${what}`} target="_blank"><Icon name="sheet" size={14} />{children}</a>;

const Money = ({ name, label, value, placeholder, required }: { name: string; label: string; value?: number | null; placeholder?: string; required?: boolean }) => {
  const [v, setV] = useState(value == null ? '' : String(value)), n = parseLKR(v);
  return <div className="field"><label htmlFor={`m-${name}`}>{label}</label><input id={`m-${name}`} name={name} value={v} onChange={(e) => setV(e.target.value)} placeholder={placeholder} required={required} autoComplete="off" /><span className="calc">{n ? money(n, false) : ''}</span></div>;
};

/** A form in a box: shows the server's answer when something is wrong. */
function Box({ title, action, url, method, extra, done, onClose, children }: { title: string; action: string; url: string; method: string; extra?: object; done: string; onClose: () => void; children: React.ReactNode }) {
  const { refresh } = useStaff();
  const { toast } = useFeedback();
  const [error, setError] = useState('');
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try { await api(url, { method, body: { ...Object.fromEntries(new FormData(e.currentTarget)), ...extra } }); toast(done); refresh(); onClose(); } catch (err) { setError((err as Error).message); }
  };
  return <form onSubmit={submit}><ModalHead title={title} onClose={onClose} /><div className="modal-body"><div className="grid-2">{children}</div><div className="err-msg" role="alert">{error}</div></div>
    <div className="modal-foot"><button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-primary">{action}</button></div></form>;
}

function BuyerFields({ id, name }: { id?: number | null; name?: string }) {
  const [buyer, setBuyer] = useState<number | null>(id ?? null);
  const [text, setText] = useState(name ?? '');
  return <><div className="field"><label>Buyer</label><BuyerPick name="buyer_id" value={buyer} onPick={(b) => { setBuyer(b?.id ?? null); if (b) setText(b.name); }} /></div>
    <div className="field"><label htmlFor="o-name">Buyer name</label><input id="o-name" name="buyer_name" value={text} onChange={(e) => setText(e.target.value)} required /></div></>;
}

function OfferForm({ land: l, onClose }: { land: LandDetail; onClose: () => void }) {
  return <Box title={`Offer for ${l.land_code}`} action="Save offer" url={`/api/lands/${l.id}/offers`} method="POST" done="Offer saved" onClose={onClose}>
    <BuyerFields /><Money name="amount" label="Offered price (Rs.)" placeholder="e.g. 4.5 Mn" required /><Money name="advance" label="Advance paid (Rs.)" placeholder="Leave empty if none" />
    <div className="field span-all"><label htmlFor="o-note">Note</label><textarea id="o-note" name="note" rows={2} placeholder="Wants to pay in two parts…" /></div>
    <p className="small muted span-all" style={{ margin: 0 }}>With an advance, the land is marked Reserved and shows as “Under offer” on the website.</p></Box>;
}
function AdvanceForm({ offer: o, onClose }: { offer: Offer; onClose: () => void }) {
  return <Box title={`Advance from ${o.buyer_name}`} action="Save" url={`/api/offers/${o.id}`} method="PATCH" done="Advance saved" onClose={onClose}>
    <Money name="advance" label="Advance paid (Rs.)" value={o.advance} placeholder="Empty = no advance" /><div className="field"><label htmlFor="a-date">Paid on</label><input id="a-date" type="date" name="advance_date" defaultValue={o.advance_date ?? todayLK()} /></div></Box>;
}
function SaleForm({ land: l, deal: d, offer: o, onClose }: { land: LandDetail; deal: Deal | null; offer?: Offer; onClose: () => void }) {
  const { me } = useStaff();
  return <Box title={d ? 'Edit sale' : `${l.land_code} is sold`} action="Save sale" url={`/api/lands/${l.id}/deal`} method="PUT" done="Sale saved" onClose={onClose}>
    <BuyerFields id={d?.buyer_id ?? o?.buyer_id} name={d?.buyer_name ?? o?.buyer_name} />
    <Money name="final_price" label="Final price (Rs.)" value={d?.final_price ?? o?.amount ?? l.total_price} required /><Money name="commission" label="Our commission (Rs.)" value={d?.commission} placeholder="e.g. 150000" />
    <Money name="advance" label="Advance already paid (Rs.)" value={d?.advance ?? o?.advance} /><div className="field"><label htmlFor="s-date">Sale date</label><input id="s-date" type="date" name="sale_date" defaultValue={d?.sale_date ?? todayLK()} required /></div>
    <div className="field"><label>Sold by</label><StaffPick name="sold_by" value={d ? d.sold_by : me.id} empty="Nobody" /></div>
    <div className="field span-all"><label htmlFor="s-note">Note</label><textarea id="s-note" name="notes" rows={2} defaultValue={d?.notes ?? ''} /></div></Box>;
}

function Plan({ deal: d }: { deal: Deal }) {
  const { refresh } = useStaff();
  const { toast, confirm } = useFeedback();
  const [open, setOpen] = useState(false);
  const planned = d.installments.reduce((s, p) => s + p.amount, 0) + (d.advance || 0), left = d.final_price - paid(d), today = todayLK();
  const mark = async (p: Installment) => { await api(`/api/installments/${p.id}`, { method: 'PATCH', body: { paid: !p.paid_date } }); toast(p.paid_date ? 'Marked as not paid' : 'Payment received'); refresh(); };
  const del = async (p: Installment) => { if (await confirm('Delete this payment?', `${money(p.amount, false)}, due ${fmtDate(p.due_date)}.`, 'Delete', true)) { await api(`/api/installments/${p.id}`, { method: 'DELETE' }); refresh(); } };
  return (
    <div className="card card-pad">
      <div className="card-top"><h3>Payment plan</h3>{planned < d.final_price && <button className="btn btn-line btn-sm" onClick={() => setOpen(true)}><Icon name="plus" size={14} />Add payments</button>}</div>
      <div className="meter" role="img" aria-label={`${money(paid(d))} of ${money(d.final_price)} paid`}><i style={{ width: `${Math.min(100, (paid(d) / d.final_price) * 100)}%` }} /></div>
      <p className="small" style={{ margin: '6px 0 10px' }}><b>{money(paid(d), false)}</b> paid{left > 0 ? <>, <b>{money(left, false)}</b> to go</> : '. Everything is paid.'}</p>
      {d.installments.length > 0 && <ul className="rows pays">{d.installments.map((p) => {
        const late = !p.paid_date && p.due_date < today;
        return <li key={p.id} className={late ? 'late' : p.paid_date ? 'off' : ''}><label className="grow"><input type="checkbox" checked={!!p.paid_date} onChange={() => mark(p)} /><span><b className="mono">{money(p.amount, false)}</b><small>{p.paid_date ? `Paid ${fmtDate(p.paid_date)}` : `${late ? 'Overdue since' : 'Due'} ${fmtDate(p.due_date)}`}</small></span></label>
          {p.paid_date && <Paper land={d.land_id} what={`pay-${p.id}`}>Receipt</Paper>}<button className="icon-btn" aria-label="Delete this payment" onClick={() => del(p)}><Icon name="trash" size={15} /></button></li>;
      })}</ul>}
      <Modal open={open} onClose={() => setOpen(false)} size="narrow"><Box title="Add payments" action="Add" url={`/api/deals/${d.id}`} method="POST" done="Payment plan saved" onClose={() => setOpen(false)}>
        <Money name="total" label="Amount to split (Rs.)" value={d.final_price - planned} required /><div className="field"><label htmlFor="p-n">Number of payments</label><input id="p-n" type="number" name="count" min={1} max={120} defaultValue={1} required /></div>
        <div className="field span-all"><label htmlFor="p-d">First payment on</label><input id="p-d" type="date" name="first_date" defaultValue={today} required /><span className="hint">The others follow on the same day of each month.</span></div></Box></Modal>
    </div>
  );
}
