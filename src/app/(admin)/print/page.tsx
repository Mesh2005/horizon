'use client';
// A receipt or an advance agreement on one sheet of paper. The browser prints it, or saves it as a PDF.
// Example: /print?land=12&what=offer-5 (advance on an offer), sale (advance on a sale), pay-7 (one payment), agreement-5.
import { useEffect, useState, type ReactNode } from 'react';
import { fmtDate, money, sizeLabel, titleCase, todayLK } from '@/lib/util';
import { rupeesInWords } from '@/lib/words';
import type { Deal, LandDetail, Offer, Settings } from '@/lib/types';
import { useApi, useStaff } from '@/components/staff/Staff';
import { Empty, Skeleton } from '@/components/staff/bits';

type Ask = { land: string; what: string };
/** A line on the paper that can be typed on before printing. */
const Line = ({ label, value, wide }: { label: string; value?: string | null; wide?: boolean }) => <input className={`line${wide ? ' wide' : ''}`} aria-label={label} placeholder={value ? undefined : label} defaultValue={value ?? ''} />;

export default function PrintPage() {
  const [ask, setAsk] = useState<Ask | null>(null);
  useEffect(() => { const q = new URLSearchParams(location.search); setAsk({ land: String(Number(q.get('land')) || 0), what: q.get('what') || '' }); }, []);
  return ask ? <Load {...ask} /> : <Skeleton />;
}

function Load({ land, what }: Ask) {
  const { data: l, error } = useApi<LandDetail>(`/api/lands/${land}`, true);
  const { data: offers } = useApi<Offer[]>(`/api/lands/${land}/offers`, true);
  const { data: sale } = useApi<{ deal: Deal | null }>(`/api/lands/${land}/deal`, true);
  const { data: s } = useApi<Settings>('/api/public/settings', true);
  if (error) return <Empty card title="Could not load this page">{error}</Empty>;
  if (!l || !offers || !sale || !s) return <Skeleton />;
  const [kind, id] = what.split('-'), offer = offers.find((o) => o.id === Number(id)), d = sale.deal;
  if (kind === 'agreement' && offer) return <Agreement l={l} o={offer} s={s} />;
  if (kind === 'offer' && offer?.advance) return <Receipt l={l} s={s} no={`${l.land_code}-A${offer.id}`} from={offer.buyer_name} date={offer.advance_date} amount={offer.advance} reason="Advance payment" price={offer.amount} sofar={offer.advance} />;
  if (kind === 'sale' && d?.advance) {
    // The same money has the same number, whether it is printed from the offer or from the sale
    const o = offers.find((x) => x.advance === d.advance && x.buyer_name === d.buyer_name);
    return <Receipt l={l} s={s} no={`${l.land_code}-A${o ? o.id : `S${d.id}`}`} from={d.buyer_name} date={o?.advance_date ?? d.sale_date} amount={d.advance} reason="Advance payment" price={d.final_price} sofar={d.advance} />;
  }
  const p = d?.installments.find((x) => x.id === Number(id));
  if (kind === 'pay' && d && p?.paid_date) {
    const before = d.installments.filter((x) => x.paid_date && (x.paid_date < p.paid_date! || (x.paid_date === p.paid_date && x.id <= p.id))).reduce((n, x) => n + x.amount, 0);
    return <Receipt l={l} s={s} no={`${l.land_code}-P${p.id}`} from={d.buyer_name} date={p.paid_date} amount={p.amount} reason="Part payment" price={d.final_price} sofar={(d.advance || 0) + before} />;
  }
  return <Empty card title="Nothing to print">This payment is not marked as received, or it was removed.</Empty>;
}

function Bar({ children, name, ready = true }: { children: ReactNode; name: string; ready?: boolean }) {
  useEffect(() => { document.title = name; }, [name]); // becomes the file name of the PDF
  return <div className="print-bar"><div>{children}</div><button className="btn btn-primary" disabled={!ready} onClick={() => print()}>Print or save as PDF</button></div>;
}
const Head = ({ s, title }: { s: Settings; title: string }) => <header><img src="/brand/horizon-logo.svg" alt="Horizon" /><div className="from">{[s.address, s.phone, s.email].filter(Boolean).map((x) => <span key={x}>{x}</span>)}</div><h1>{title}</h1></header>;
const place = (l: LandDetail) => [l.land_code, titleCase(l.town), l.total_perches ? sizeLabel(l.total_perches) : ''].filter(Boolean).join(', ');

function Receipt({ l, s, no, from, date, amount, reason, price, sofar }: { l: LandDetail; s: Settings; no: string; from: string; date: string | null; amount: number; reason: string; price: number; sofar: number }) {
  const { me } = useStaff();
  return <>
    <Bar name={`Receipt ${no}`}>Check the receipt. You can type on the lines. What you type is only on the paper and is not saved.</Bar>
    <main className="paper"><Head s={s} title="Receipt" />
      <div className="two"><p>Receipt no. <b>{no}</b></p><p>Date <b>{fmtDate(date)}</b></p></div>
      <table><tbody>
        <tr><th>Received from</th><td><b>{from}</b></td></tr>
        <tr><th>Amount</th><td><b className="big">{money(amount, false)}</b><br />{rupeesInWords(amount)}</td></tr>
        <tr><th>For</th><td>{reason} for land {place(l)}</td></tr>
        <tr><th>Paid by</th><td><Line label="Cash, cheque or bank transfer" wide /></td></tr>
        <tr><th>Agreed price</th><td>{money(price, false)}</td></tr>
        <tr><th>Paid so far</th><td>{money(sofar, false)}</td></tr>
        <tr><th>Still to pay</th><td>{money(Math.max(0, price - sofar), false)}</td></tr>
      </tbody></table>
      <div className="signs"><div><span />Received by {me.name}<br />for {s.company_name || 'Horizon'}</div><div><span />{from}</div></div>
    </main></>;
}

function Agreement({ l, o, s }: { l: LandDetail; o: Offer; s: Settings }) {
  const [checked, setChecked] = useState(false);
  const adv = o.advance || 0;
  return <>
    <Bar name={`Advance agreement ${l.land_code}`}><b>Let a lawyer check this wording before you use it.</b> It is a simple first draft, not legal advice. Fill in the empty lines, then print. What you type is not saved.
      <label className="tick"><input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />A lawyer has checked this wording. Remove the word DRAFT.</label></Bar>
    <main className={`paper${checked ? '' : ' draft'}`}><Head s={s} title={checked ? 'Advance payment agreement' : 'Advance payment agreement (DRAFT)'} />
      <p>Made on <Line label="Date" value={fmtDate(o.advance_date ?? todayLK())} /> between:</p>
      <ol className="who"><li><b>The seller:</b> <Line label="Seller name" value={titleCase(l.owner_name)} wide /> NIC no. <Line label="Seller NIC" /><br />Address <Line label="Seller address" wide /></li>
        <li><b>The buyer:</b> <Line label="Buyer name" value={o.buyer_name} wide /> NIC no. <Line label="Buyer NIC" /><br />Address <Line label="Buyer address" wide /></li></ol>
      <h2>The land</h2>
      <p>{[l.property_type === 'With house' ? 'Land with a house' : l.property_type === 'With building' ? 'Land with a building' : 'Land', l.total_perches ? `of ${sizeLabel(l.total_perches)}` : '', l.town ? `in ${titleCase(l.town)}` : ''].filter(Boolean).join(' ')} (reference {l.land_code}). Deed no. <Line label="Deed number" /> Survey plan no. <Line label="Plan number" /></p>
      <h2>The money</h2>
      <table><tbody><tr><th>Agreed price</th><td><b>{money(o.amount, false)}</b><br />{rupeesInWords(o.amount)}</td></tr>
        <tr><th>Advance paid</th><td><b>{adv ? money(adv, false) : 'Rs. '}</b>{adv ? <><br />{rupeesInWords(adv)}</> : <Line label="Advance" />}</td></tr>
        <tr><th>Still to pay</th><td><b>{adv ? money(o.amount - adv, false) : 'Rs. '}</b>{!adv && <Line label="Balance" />}</td></tr></tbody></table>
      <h2>What both sides agree</h2>
      <ol><li>The seller agrees to sell the land to the buyer at the agreed price, and will not offer it to anyone else until <Line label="Last day" />.</li>
        <li>The buyer pays the rest on or before that day, when the deed of transfer is signed.</li>
        <li>If the seller does not sell, or the deed is not clear, the seller returns the full advance to the buyer within <Line label="Days to return" value="14" /> days.</li>
        <li>If the buyer does not buy, this happens with the advance: <Line label="If the buyer does not buy" wide /></li>
        <li>Notary and stamp costs are paid by <Line label="Who pays the costs" />.</li><li>Other points: <Line label="Other points" wide /></li></ol>
      <div className="signs"><div><span />The seller</div><div><span />The buyer</div></div>
      <div className="signs"><div><span />Witness 1, name and NIC</div><div><span />Witness 2, name and NIC</div></div>
    </main></>;
}
