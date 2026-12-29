'use client';
import { useEffect, useRef, useState } from 'react';
import { isReduced } from '@/lib/client/motion';
import Heading from './Heading';

const rs = (n: number) => 'Rs. ' + Math.round(n).toLocaleString('en-US');

/** Rolls to a new number instead of jumping. Starts at the right number, so it is never wrong on screen for long. */
function Rolling({ to }: { to: number }) {
  const el = useRef<HTMLElement>(null), at = useRef(to), first = useRef(to);
  useEffect(() => {
    const from = at.current, start = performance.now(); let raf = 0;
    const tick = (t: number) => {
      const p = isReduced() ? 1 : Math.min(1, Math.max(0, (t - start) / 450));
      at.current = from + (to - from) * (1 - (1 - p) ** 3);
      if (el.current) el.current.textContent = rs(at.current);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return <b ref={el}>{rs(first.current)}</b>;
}

/** A rough monthly payment for a bank loan. The starting rate is only an example. */
export default function LoanEstimate({ price }: { price: number }) {
  const [down, setDown] = useState(30), [rate, setRate] = useState(12), [years, setYears] = useState(15);
  const loan = price * (1 - down / 100), r = rate / 1200;
  const pay = (loan * r) / (1 - (1 + r) ** (-years * 12));
  const row = (id: string, label: string, text: string, value: number, set: (n: number) => void, min: number, max: number, step = 1) => (
    <div className="loan-row"><label htmlFor={id}>{label}</label><output htmlFor={id}>{text}</output>
      <input id={id} type="range" min={min} max={max} step={step} value={value} aria-valuetext={text} onChange={(e) => set(+e.target.value)} /></div>
  );
  return (
    <section>
      <Heading>What it could cost each month</Heading>
      <p>Move the sliders. Your bank sets the final rate and decides how much it lends.</p>
      <div className="loan-pay"><Rolling to={pay} /> a month</div>
      {row('loan-down', 'You pay first', `${down}% (${rs((price * down) / 100)})`, down, setDown, 10, 80, 5)}
      {row('loan-rate', 'Interest rate a year', `${rate}%`, rate, setRate, 8, 20, 0.5)}
      {row('loan-years', 'Years to pay', String(years), years, setYears, 3, 25)}
      <p className="land-small">For a loan of {rs(loan)}. The starting rate is an example, not an offer.</p>
    </section>
  );
}
