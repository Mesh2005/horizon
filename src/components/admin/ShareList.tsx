'use client';
// "Private list for a buyer": a page with a few chosen lands that only people with the link can open.
import { useState } from 'react';
import { api } from '@/lib/client/api';
import { fmtDate, titleCase, waLink } from '@/lib/util';
import type { Buyer, LandRow, Share } from '@/lib/types';
import Icon from '@/components/staff/Icon';
import Modal, { ModalHead } from '@/components/staff/Modal';
import { useFeedback } from '@/components/staff/Feedback';
import { useApi, useStaff } from '@/components/staff/Staff';
import { BuyerPick } from './Tasks';

type For = Pick<Buyer, 'id' | 'name' | 'phone'>;
const linkOf = (token: string) => `${location.origin}/list/${token}`;
const message = (name: string, token: string) => `Hello ${name.split(' ')[0]}, here are some lands that may suit you:\n\n${linkOf(token)}\n\nWhich one would you like to visit?`;

function SendButtons({ token, buyer }: { token: string; buyer: Pick<Buyer, 'name' | 'phone'> }) {
  const { toast } = useFeedback();
  const wa = waLink(buyer.phone, message(buyer.name, token));
  const copy = () => navigator.clipboard.writeText(linkOf(token)).then(() => toast('Link copied')).catch(() => toast('Could not copy. Open the list and copy the address.', 'err'));
  return <>{wa && <a className="btn btn-line btn-sm wa" href={wa} target="_blank" rel="noopener"><Icon name="wa" size={15} />Send on WhatsApp</a>}
    <button type="button" className="btn btn-line btn-sm" onClick={copy}>Copy link</button><a className="btn btn-line btn-sm" href={linkOf(token)} target="_blank">Open</a></>;
}

export function ShareModal({ lands, buyer, onClose }: { lands: LandRow[] | null; buyer?: For; onClose: () => void }) {
  return <Modal open={!!lands} onClose={onClose} size="narrow">{lands && <ShareForm lands={lands} buyer={buyer} onClose={onClose} />}</Modal>;
}
function ShareForm({ lands, buyer, onClose }: { lands: LandRow[]; buyer?: For; onClose: () => void }) {
  const { refresh } = useStaff();
  const [to, setTo] = useState<For | null>(buyer ?? null);
  const [token, setToken] = useState('');
  const [error, setError] = useState('');
  const make = async () => {
    setError('');
    try { setToken((await api<{ token: string }>('/api/shares', { method: 'POST', body: { buyer_id: to?.id, lands: lands.map((l) => l.id) } })).token); refresh(); } catch (e) { setError((e as Error).message); }
  };
  return <>
    <ModalHead title="Private list for a buyer" onClose={onClose} />
    <div className="modal-body" style={{ display: 'grid', gap: 14 }}>
      <p style={{ margin: 0 }}>{lands.length} land{lands.length === 1 ? '' : 's'}: <b>{lands.map((l) => l.land_code).join(', ')}</b></p>
      {token ? <><p className="note good">The list is ready. Only people with this link can open it, for 30 days.</p><div className="chips">{to && <SendButtons token={token} buyer={to} />}</div></> : <>
        {buyer ? <p style={{ margin: 0 }}>For <b>{buyer.name}</b></p> : <div className="field"><label>Buyer</label><BuyerPick value={to?.id ?? null} onPick={setTo} empty="Choose a buyer…" /></div>}
        <p className="small muted" style={{ margin: 0 }}>The buyer sees photos, size, price, town and road, also for lands that are not on the website. The owner, the exact place and your notes are never shown. A land that is sold disappears from the list.</p></>}
      <div className="err-msg" role="alert">{error}</div>
    </div>
    <div className="modal-foot"><button type="button" className="btn btn-ghost" onClick={onClose}>{token ? 'Close' : 'Cancel'}</button>{!token && <button type="button" className="btn btn-primary" disabled={!to} onClick={make}>Make the list</button>}</div>
  </>;
}

/** The lists this buyer already got. */
export function BuyerLists({ buyer }: { buyer: For }) {
  const { data } = useApi<Share[]>('/api/shares');
  const { data: lands } = useApi<LandRow[]>('/api/lands');
  const { refresh } = useStaff();
  const { toast, confirm } = useFeedback();
  const mine = (data || []).filter((s) => s.buyer_id === buyer.id);
  if (!mine.length) return null;
  const del = async (s: Share) => { if (await confirm('Stop this list?', 'The link stops working at once.', 'Stop it', true)) { await api(`/api/shares/${s.token}`, { method: 'DELETE' }); toast('The link no longer works'); refresh(); } };
  const name = (id: number) => { const l = lands?.find((x) => x.id === id); return l ? [l.land_code, titleCase(l.town)].filter(Boolean).join(' ') : ''; };
  return <div className="card card-pad"><h3>Private lists</h3><ul className="rows">{mine.map((s) => <li key={s.token}>
    <div className="grow"><b>{s.lands.map(name).filter(Boolean).join(', ')}</b><small>Made by {s.by}. Works until {fmtDate(new Date(s.until).toISOString().slice(0, 10))}.</small></div>
    <div className="row-foot" style={{ flexWrap: 'wrap' }}><SendButtons token={s.token} buyer={buyer} /><button className="btn btn-ghost btn-sm" onClick={() => del(s)}>Stop</button></div></li>)}</ul></div>;
}
