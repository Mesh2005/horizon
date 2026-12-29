'use client';
import { useEffect, useRef, useState } from 'react';
import { phones } from '@/lib/util';

const tel = (phone: string) => 'tel:' + phone.replace(/\s/g, '');
const waLink = (wa: string, code: string, title: string) => `https://wa.me/${wa}?text=${encodeURIComponent(`Hello Horizon, I'm interested in ${code} (${title}). Please send me the details.`)}`;
interface Props { code: string; title: string; phone: string; wa: string }

/** WhatsApp, call and share, under the price. */
export function LandActions({ code, title, phone, wa }: Props) {
  const [note, setNote] = useState('');
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const share = async () => {
    const url = location.origin + location.pathname;
    // Phones open their own share list; computers copy the link
    if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ title, url }).catch(() => {}); return; }
    const ok = await navigator.clipboard.writeText(url).then(() => true, () => false);
    setNote(ok ? 'Link copied' : 'Could not copy');
    clearTimeout(timer.current); timer.current = window.setTimeout(() => setNote(''), 2500);
  };
  return (
    <div className="land-acts">
      {wa && <a className="btn btn-sun land-wa" href={waLink(wa, code, title)} target="_blank" rel="noopener">WhatsApp about this property</a>}
      {phones(phone).map((p) => <a key={p} className="btn land-line land-call" href={tel(p)}>Call {p}</a>)}
      {!wa && !phone && <a className="btn btn-green land-call" href="#ask">Ask for a visit</a>}
      <button type="button" className="btn land-line" onClick={share}><span role="status">{note || 'Share'}</span></button>
    </div>
  );
}

/** Stays at the bottom of the screen on phones. */
export function LandBar({ code, title, phone, wa }: Props) {
  return (
    <div className="land-bar">
      {wa ? <a className="btn btn-sun" href={waLink(wa, code, title)} target="_blank" rel="noopener">WhatsApp</a> : <a className="btn btn-green" href="#ask">Ask for a visit</a>}
      {phone && <a className="btn land-line" href={tel(phones(phone)[0] ?? phone)}>Call</a>}
    </div>
  );
}
