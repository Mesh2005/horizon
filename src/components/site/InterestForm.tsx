'use client';
import { useState, type FormEvent } from 'react';
import { api } from '@/lib/client/api';
import { CheckIcon } from './icons';

export default function InterestForm({ code }: { code: string }) {
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [sending, setSending] = useState(false);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    if (!data.name.trim() || !data.phone.trim()) { setError('Please enter your name and phone.'); return; }
    setSending(true);
    try { await api('/api/public/inquiries', { method: 'POST', body: { ...data, kind: 'listing', land_code: code } }); setDone(true); }
    catch (err) { setError((err as Error).message); setSending(false); }
  };

  if (done) return <div className="success-state"><div className="check"><CheckIcon /></div><b>Thank you! We&apos;ll call you soon.</b></div>;
  return (
    <form onSubmit={submit} noValidate>
      <input className="hp" type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      <div className="field"><label htmlFor="i-name">Your name *</label><input id="i-name" name="name" required autoComplete="name" /></div>
      <div className="field"><label htmlFor="i-phone">Phone / WhatsApp *</label><input id="i-phone" name="phone" type="tel" required autoComplete="tel" /></div>
      <div className="field"><label htmlFor="i-msg">Message</label><textarea id="i-msg" name="message" rows={3} defaultValue={`I'm interested in ${code}. Please call me.`} /></div>
      <button className="btn btn-green" style={{ width: '100%' }} type="submit" disabled={sending}>{sending ? 'Sending…' : 'Request details'}</button>
      <p className={`form-msg${error ? ' err' : ''}`} role="status">{error}</p>
    </form>
  );
}
