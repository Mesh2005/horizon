'use client';
// Evening home: choose a floor and the storeys above lift off, choose a room and the camera flies in.
// Every move is a short run of rendered pictures, played forwards to go in and backwards to come out.
import { useCallback, useEffect, useRef, useState } from 'react';
import { isReduced } from '@/lib/client/motion';

type Floor = 'ground' | 'upper';
type Room = 'living' | 'kitchen' | 'bedroom' | 'bathroom';
type Path = Floor | Room;
const LAST: Record<Path, number> = { ground: 24, upper: 24, living: 22, kitchen: 22, bedroom: 22, bathroom: 22 };
const FLOORS: Record<Floor, { name: string; note: string; area: string; rooms: Room[] }> = {
  ground: { name: 'Ground floor', note: 'Living, dining and kitchen in one open space', area: '640,440 900,395 1230,450 1160,620 656,705 530,640 470,480', rooms: ['living', 'kitchen'] },
  upper: { name: 'Upper floor', note: 'A quiet bedroom with its own bathroom', area: '740,140 1010,262 900,300 900,390 640,430 540,380 540,300 470,285', rooms: ['bedroom', 'bathroom'] },
};
const ROOMS: Record<Room, { name: string; note: string; area: string; floor: Floor }> = {
  living: { name: 'Living room', note: 'Garden on two sides, dining table behind you', area: '780,130 1000,80 1140,390 770,480', floor: 'ground' },
  kitchen: { name: 'Kitchen', note: 'An island for quick breakfasts', area: '430,250 780,130 770,480 530,570', floor: 'ground' },
  bedroom: { name: 'Bedroom', note: 'Soft light at the end of the day', area: '680,170 960,110 1120,380 810,480', floor: 'upper' },
  bathroom: { name: 'Bathroom', note: 'A bath under the window', area: '480,250 680,170 810,480 610,540', floor: 'upper' },
};
const url = (phone: boolean, p: Path, i: number) => `/film/3/${phone ? 'tm' : 'td'}/${p}-${String(i).padStart(2, '0')}.webp`;

export default function HomeTour() {
  const root = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const files = useRef(new Map<string, Promise<Blob>>()), shown = useRef<ImageBitmap | null>(null), busy = useRef(false), panel = useRef<HTMLDivElement>(null);
  const [floor, setFloor] = useState<Floor | null>(null), [room, setRoom] = useState<Room | null>(null), [moving, setMoving] = useState(false), [near, setNear] = useState(false), [failed, setFailed] = useState(false);
  const phone = useRef(false);

  const get = useCallback((p: Path, i: number) => {
    const u = url(phone.current, p, i); let f = files.current.get(u);
    if (!f) { f = fetch(u, { priority: 'low' }).then((r) => { if (!r.ok) throw new Error(u); return r.blob(); }); f.catch(() => files.current.delete(u)); files.current.set(u, f); }
    return f;
  }, []);
  const fetchPath = useCallback((p: Path) => { for (let i = LAST[p]; i >= 0; i--) get(p, i).catch(() => {}); }, [get]);
  const draw = useCallback((b: ImageBitmap, alpha = 1) => {
    const c = canvas.current; if (!c) return;
    if (alpha === 1 && c.width !== b.width) { c.width = b.width; c.height = b.height; }
    const g = c.getContext('2d')!; g.globalAlpha = alpha; g.drawImage(b, 0, 0, c.width, c.height); g.globalAlpha = 1;
  }, []);
  const show = useCallback(async (p: Path, i: number) => { const b = await createImageBitmap(await get(p, i)); draw(b); shown.current?.close(); shown.current = b; }, [draw, get]);

  // Fetches the pictures only when the visitor gets close
  useEffect(() => {
    phone.current = innerWidth / innerHeight < 0.95;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); setNear(true); show('ground', 0).catch(() => setFailed(true)); fetchPath('ground'); fetchPath('upper'); } }, { rootMargin: '80% 0px' });
    io.observe(root.current!);
    return () => io.disconnect();
  }, [fetchPath, show]);

  /** Plays one move. The picture stays where it is until all steps of the move are ready. */
  const play = useCallback(async (p: Path, back: boolean) => {
    const n = LAST[p];
    if (isReduced()) return show(p, back ? 0 : n);
    const steps = await Promise.all([...Array(n + 1)].map(async (_, i) => createImageBitmap(await get(p, i))));
    await new Promise<void>((done) => {
      const time = n * 62; let from = 0, last = -1;
      const tick = (now: number) => {
        from ||= now; const t = Math.min(1, (now - from) / time), i = Math.round((back ? 1 - t : t) * n);
        if (i !== last) { draw(steps[i]); last = i; }
        if (t < 1) requestAnimationFrame(tick); else done();
      };
      requestAnimationFrame(tick);
    });
    shown.current?.close(); shown.current = steps[back ? 0 : n]; steps.forEach((b) => { if (b !== shown.current) b.close(); });
  }, [draw, get, show]);
  const blend = useCallback(async (p: Path) => {
    const b = await createImageBitmap(await get(p, LAST[p])), old = shown.current;
    if (!isReduced() && old) await new Promise<void>((done) => { let from = 0; const tick = (now: number) => { from ||= now; const t = Math.min(1, (now - from) / 550); draw(old); if (t > 0) draw(b, t); if (t < 1) requestAnimationFrame(tick); else done(); }; requestAnimationFrame(tick); });
    draw(b); old?.close(); shown.current = b;
  }, [draw, get]);

  const move = async (work: () => Promise<void>, after: () => void) => {
    if (busy.current) return;
    busy.current = true; setMoving(true); setFailed(false);
    try { await work(); after(); } catch { setFailed(true); }
    busy.current = false; setMoving(false);
    requestAnimationFrame(() => panel.current?.focus({ preventScroll: true }));
  };
  const openFloor = (f: Floor) => move(() => play(f, false), () => { setFloor(f); FLOORS[f].rooms.forEach(fetchPath); });
  const openRoom = (r: Room) => move(() => (room ? blend(r) : play(r, false)), () => setRoom(r));
  const back = () => (room ? move(() => play(room, true), () => setRoom(null)) : floor && move(() => play(floor, true), () => setFloor(null)));

  const at = room ? ROOMS[room] : floor ? FLOORS[floor] : null;
  const areas: { key: string; area: string; go: () => void }[] = room ? [] : floor ? FLOORS[floor].rooms.map((r) => ({ key: r, area: ROOMS[r].area, go: () => openRoom(r) })) : (['upper', 'ground'] as Floor[]).map((f) => ({ key: f, area: FLOORS[f].area, go: () => openFloor(f) }));
  const [hot, setHot] = useState('');
  const link = (key: string) => ({ onPointerEnter: () => setHot(key), onPointerLeave: () => setHot('') });

  return (
    <section ref={root} className={`tour${moving ? ' moving' : ''}${room ? ' inside' : ''}`} id="inside" aria-label="Step inside an example home">
      <div className="tour-view">
        <canvas ref={canvas} width={1600} height={900} aria-hidden="true" />
        {near && !moving && ['0 0 1600 900', '330 0 900 900'].map((box, i) => (
          <svg key={box} className={i ? 'tour-areas on-phone' : 'tour-areas'} viewBox={box} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            {areas.map((a) => <polygon key={a.key} points={a.area} className={hot === a.key ? 'hot' : ''} onClick={a.go} {...link(a.key)} />)}
          </svg>))}
        <div className="tour-shade" />
      </div>
      <div className="wrap tour-ui" ref={panel} tabIndex={-1}>
        <div className="tour-words" aria-live="polite">
          {at ? <button type="button" className="tour-back" onClick={back} disabled={moving}>← {room ? 'Back to the floor plan' : 'Back outside'}</button> : null}
          <h2>{at ? at.name : 'Evening falls. Step inside.'}</h2>
          <p>{failed ? 'The pictures could not load. Check your connection and try again.' : at ? at.note : 'Click a floor of the house, then a room.'}</p>
        </div>
        <div className="tour-picks" role="group" aria-label={floor ? 'Rooms' : 'Floors'}>
          {floor
            ? FLOORS[floor].rooms.map((r) => <button key={r} type="button" aria-pressed={r === room} disabled={moving || r === room} onClick={() => openRoom(r)} {...link(r)}>{ROOMS[r].name}</button>)
            : (Object.keys(FLOORS) as Floor[]).map((f) => <button key={f} type="button" disabled={moving} onClick={() => openFloor(f)} {...link(f)}>{FLOORS[f].name}</button>)}
        </div>
        <small className="tour-note">Example home, shown as a 3D picture. It is not a property for sale.</small>
      </div>
    </section>
  );
}
