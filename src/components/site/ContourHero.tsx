'use client';
// First screen: survey lines run around one big word, and scrolling reshapes the word: Land, Buy, Sell, Home.
import { useEffect, useRef, useState } from 'react';
import { isReduced } from '@/lib/client/motion';
import { contours, type Contours } from './contours';
import { TabLink } from './Effects';
import { Words } from './Heading';
import HeroSearch from './HeroSearch';

const WORDS = ['Land', 'Buy', 'Sell', 'Home'], LAST = WORDS.length - 1;
const GROUND = [[0.030, 0.155, 0.110], [0.060, 0.300, 0.180], [0.020, 0.115, 0.125], [0.045, 0.215, 0.120]];
const INK = [[0.51, 0.945, 0.031], [0.96, 0.98, 0.90], [0.98, 0.80, 0.30], [1, 1, 1]];
const clamp = (v: number) => Math.min(1, Math.max(0, v));

export default function ContourHero() {
  const root = useRef<HTMLElement>(null), holder = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);

  useEffect(() => {
    const el = root.current!, box = holder.current!;
    let view: Contours | null = null, raf = 0, gone = false, seen = true, k = 0, last = -1, born = 0, x = 0.5, y = 0.3, tx = 0.5, ty = 0.3, lift = 0, over = 0;
    const frame = (now: number) => {
      raf = 0;
      const still = isReduced(), r = el.getBoundingClientRect(), to = clamp(-r.top / (r.height - innerHeight)) * LAST;
      k = still ? to : k + (to - k) * 0.16; if (Math.abs(to - k) < 0.0006) k = to;
      const s = Math.round(k); if (s !== last) setStep(last = s);
      // Each word rests for a while, then flows into the next one
      const i = Math.min(LAST - 1, Math.floor(k)), f = clamp((k - i - 0.2) / 0.6), m = f * f * (3 - 2 * f), mix = (a: number[][]) => a[i].map((v, c) => v + (a[i + 1][c] - v) * m);
      x += (tx - x) * 0.09; y += (ty - y) * 0.09; lift += (over - lift) * 0.06; born ||= now;
      view?.draw({ word: i, pass: m, ground: mix(GROUND), ink: mix(INK), shown: still ? 3 : 1.6 * (1 - Math.pow(1 - clamp((now - born) / 2600), 3)) + 0.02, time: still ? 0 : (now - born) / 1000, x, y, lift: still ? 0 : lift });
      if (seen && !document.hidden && (!still || k !== to)) raf = requestAnimationFrame(frame);
    };
    const wake = () => { raf ||= requestAnimationFrame(frame); };
    const move = (e: PointerEvent) => { if (e.pointerType !== 'mouse') return; tx = e.clientX / innerWidth; ty = e.clientY / innerHeight; over = 1; };
    const leave = () => { over = 0; };
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); }); io.observe(el);
    const font = getComputedStyle(box).fontFamily;
    Promise.race([document.fonts.load(`600 100px ${font}`, WORDS.join('')), new Promise((ok) => setTimeout(ok, 2500))]).catch(() => {}).then(() => {
      if (gone) return;
      try { view = contours(box, WORDS, () => (innerWidth / innerHeight < 0.9 ? 0.27 : 0.385)); } catch (e) { console.error(e); }
      if (view) el.dataset.ready = ''; wake();
    });
    const on: [EventTarget, string, () => void][] = [[window, 'scroll', wake], [window, 'resize', wake], [window, 'hz-motion', wake], [document, 'visibilitychange', wake], [el, 'pointerleave', leave]];
    on.forEach(([t, n, fn]) => t.addEventListener(n, fn, { passive: true })); el.addEventListener('pointermove', move);
    return () => { gone = true; cancelAnimationFrame(raf); raf = -1; io.disconnect(); view?.dispose(); on.forEach(([t, n, fn]) => t.removeEventListener(n, fn)); el.removeEventListener('pointermove', move); };
  }, []);

  const on = (i: number) => ({ className: `ground-copy${step === i ? ' on' : ''}`, inert: step !== i });
  return (
    <section ref={root} className="ground" id="top" data-step={step}>
      <div className="ground-stage">
        <div className="ground-view" ref={holder} aria-hidden="true"><b>{WORDS[step]}</b></div>
        <div className="wrap ground-in">
          <div className="ground-words">
            <div {...on(0)}><h1 className="rise first"><Words>Buy and sell land in Kurunegala.</Words></h1><p>Every deed is checked before you visit. One team stays with you until it is signed.</p></div>
            <div {...on(1)}><h2>Tell us what you need. We match the land.</h2><p>Your budget, the size in perches and the area. We compare them with our whole list.</p></div>
            <div {...on(2)}><h2>Own land? We find the buyer.</h2><p>We visit, take the photos, advertise it and handle the papers.</p></div>
            <div {...on(3)}><h2>It starts with the right piece of land.</h2><p>Houses and commercial buildings are on our list too.</p></div>
          </div>
          <div className="ground-actions"><a className={`btn ${step === 2 ? 'btn-clear' : 'btn-gold'}`} href="#listings">Buy land</a><TabLink className={`btn ${step === 2 ? 'btn-gold' : 'btn-clear'}`} tab="sell">Sell my land</TabLink></div>
          <div className="ground-search"><HeroSearch /></div>
        </div>
      </div>
    </section>
  );
}
