'use client';
// The opening: one plot of land that fills the screen while scrolling builds a home on it, stage by stage.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { isReduced, setMotion } from '@/lib/client/motion';
import { TabLink } from './Effects';
import Film from './Film';
import { glideTo } from './SmoothScroll';

const STAGES: { nav: string; title: string; text: string; action?: ReactNode }[] = [
  { nav: 'Plan', title: '', text: '' },
  { nav: 'Foundation', title: 'Foundation', text: 'Clear deed, firm ground. We check both before you buy.' },
  { nav: 'Structure', title: 'Structure', text: 'Columns, beams and slab. Good road access brings every delivery to the site.' },
  { nav: 'Roof', title: 'Walls and roof', text: 'Brick by brick, then tiles overhead before the monsoon arrives.' },
  { nav: 'Finish', title: 'Finishing', text: 'White walls, timber doors and a garden that is starting to grow.' },
  { nav: 'Home', title: 'Home', text: 'It all began with the right piece of land. Let us help you find yours.', action: <><a className="btn btn-gold" href="#listings">Browse properties</a><TabLink className="btn btn-clear" tab="buy">Tell us what you need</TabLink></> },
];
const LAST = STAGES.length - 1;

export default function Story() {
  const root = useRef<HTMLElement>(null), stage = useRef(0);
  const [current, setCurrent] = useState(0);
  const span = () => { const r = root.current!; return { top: r.getBoundingClientRect().top + scrollY, run: r.offsetHeight - innerHeight }; };
  const go = (i: number, seconds?: number) => { const { top, run } = span(); glideTo(top + (run * i) / LAST, seconds); };

  useEffect(() => {
    const on = () => {
      const { top, run } = span(), p = Math.min(1, Math.max(0, (scrollY - top) / run));
      stage.current = p * LAST; setCurrent(Math.round(p * LAST));
      root.current!.style.setProperty('--p', p.toFixed(4));
    };
    on(); addEventListener('scroll', on, { passive: true });
    const ro = new ResizeObserver(on); ro.observe(root.current!);
    return () => { removeEventListener('scroll', on); ro.disconnect(); };
  }, []);

  const watch = () => {
    // Asking to watch the build also switches animations on for devices that ask for less movement
    if (!isReduced()) return go(LAST, 18);
    setMotion('full'); setTimeout(() => go(LAST, 18), 80);
  };

  return (
    <section ref={root} className="story" id="top" style={{ '--stages': LAST } as CSSProperties}>
      <div className="story-stage">
        <Film stage={stage} />
        <div className="story-shade" />
        <div className="story-words">
          <div className={`stage-copy intro${current === 0 ? ' on' : ''}`} inert={current !== 0}>
            <span className="stage-label">Land and homes in Kurunegala</span>
            <h1>Every home starts with the right land.</h1>
            <p>We find it, check the deed and help you buy it. Scroll to watch one plot become a home.</p>
            <div className="stage-actions">
              <button type="button" className="btn btn-gold" onClick={watch}><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 1l9 5-9 5z" fill="currentColor" /></svg>Watch it being built</button>
              <a className="btn btn-clear" href="#listings">Browse properties</a>
            </div>
          </div>
          {STAGES.slice(1).map((s, k) => (
            <div key={s.nav} className={`stage-copy${current === k + 1 ? ' on' : ''}`} inert={current !== k + 1}>
              <span className="stage-label">Stage {k + 1}</span>
              <h2>{s.title}</h2>
              <p>{s.text}</p>
              {s.action && <div className="stage-actions">{s.action}</div>}
            </div>
          ))}
        </div>
        <nav className="stage-bar" aria-label="Building stages">
          <i aria-hidden="true" />
          <ol>{STAGES.map((s, i) => (
            <li key={s.nav} style={{ left: `${(i / LAST) * 100}%` }}><button type="button" aria-current={i === current ? 'step' : undefined} onClick={() => go(i)}>{s.nav}</button></li>))}</ol>
        </nav>
      </div>
    </section>
  );
}
