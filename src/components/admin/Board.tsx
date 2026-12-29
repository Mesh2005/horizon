'use client';
// Columns with cards that can be dragged from one to the next. On a phone, the list on each card moves it.
import { useState, type ReactNode } from 'react';
import { statusClass } from '@/lib/util';

const MANY = 40;
export default function Board<T extends { id: number }>({ columns, items, columnOf, card, onMove, name }: {
  columns: string[]; items: T[]; columnOf: (x: T) => string; card: (x: T) => ReactNode; onMove: (x: T, to: string) => void; name: (x: T) => string;
}) {
  const [drag, setDrag] = useState<T | null>(null);
  const [over, setOver] = useState('');
  return (
    <div className="board">
      {columns.map((c) => {
        const mine = items.filter((x) => columnOf(x) === c);
        return (
          <section key={c} className={`board-col${over === c && drag && columnOf(drag) !== c ? ' over' : ''}`} aria-label={c}
            onDragOver={(e) => { if (drag) { e.preventDefault(); setOver(c); } }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(''); }}
            onDrop={(e) => { e.preventDefault(); if (drag && columnOf(drag) !== c) onMove(drag, c); setDrag(null); setOver(''); }}>
            <h3><span className={`pill ${statusClass(c)}`}>{c}</span><b>{mine.length}</b></h3>
            <div className="board-cards">
              {mine.slice(0, MANY).map((x) => (
                <article key={x.id} className={`board-card${drag?.id === x.id ? ' moving' : ''}`} draggable onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(x.id)); setDrag(x); }} onDragEnd={() => { setDrag(null); setOver(''); }}>
                  {card(x)}
                  <select className="move" aria-label={`Move ${name(x)}`} value={c} onChange={(e) => onMove(x, e.target.value)}>{columns.map((k) => <option key={k}>{k}</option>)}</select>
                </article>))}
              {mine.length > MANY && <p className="small muted">{mine.length - MANY} more. Use the filters to see them.</p>}
              {!mine.length && <p className="board-none">Nothing here</p>}
            </div>
          </section>);
      })}
    </div>
  );
}
