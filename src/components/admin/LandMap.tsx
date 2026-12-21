'use client';
import 'leaflet/dist/leaflet.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import { load } from '@/lib/client/api';
import { freeMap, googleMap, type MapEngine, type MapPin } from '@/lib/client/maps';
import { money, titleCase } from '@/lib/util';
import type { LandRow } from '@/lib/types';

export const kindOf = (l: Pick<LandRow, 'property_type'>) => (l.property_type === 'With house' ? 'house' : l.property_type === 'With building' ? 'building' : 'land');
const label = (l: LandRow) => (l.total_price == null ? l.land_code : money(l.total_price).replace('Rs. ', ''));

interface Props {
  lands: LandRow[]; selected: number | null; onSelect: (id: number) => void;
  /** True while staff choose the spot of a land. */
  placing: boolean; draft: { lat: number; lng: number } | null; onPlace: (at: { lat: number; lng: number }) => void;
}

export default function LandMap({ lands, selected, onSelect, placing, draft, onPlace }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapEngine | null>(null);
  const [note, setNote] = useState('');
  const live = useRef({ onSelect, onPlace, placing });
  useEffect(() => { live.current = { onSelect, onPlace, placing }; });

  useEffect(() => {
    let gone = false, engine: MapEngine | null = null;
    // Each engine gets a clean box of its own
    const newBox = () => { const b = document.createElement('div'); b.className = 'land-map-box'; wrap.current!.replaceChildren(b); return b; };
    const start = (e: MapEngine) => {
      if (gone) { e.destroy(); return; }
      engine = e; e.onClick((lat, lng) => { if (live.current.placing) live.current.onPlace({ lat, lng }); }); setMap(e);
    };
    const free = async (why = '') => { if (gone) return; engine?.destroy(); engine = null; setNote(why); start(await freeMap(newBox())); };
    (async () => {
      const key = await load<{ key: string }>('/api/map-key').then((r) => r.key).catch(() => '');
      if (gone) return;
      if (!key) return free();
      try { start(await googleMap(newBox(), key, () => { free('Google did not accept the map key, so the free map is shown. Check the key in Settings.'); })); }
      catch { await free('Google Maps did not load, so the free map is shown.'); }
    })().catch(() => { if (!gone) setNote('The map could not load. Check the internet connection.'); });
    return () => { gone = true; engine?.destroy(); };
  }, []);

  const pins = useMemo<MapPin[]>(() => lands.filter((l) => l.lat != null && l.lng != null).map((l) => ({
    id: l.id, lat: l.lat!, lng: l.lng!, kind: kindOf(l), label: label(l), title: `${l.land_code}, ${titleCase(l.town || l.location || '')}, ${money(l.total_price)}`,
  })), [lands]);
  const where = pins.map((p) => `${p.id}:${p.lat}:${p.lng}`).join();

  useEffect(() => { map?.setPins(pins, (id) => live.current.onSelect(id)); }, [map, pins]);
  // Moves the view only when other lands are shown, not on every reload
  useEffect(() => { if (map && !live.current.placing) map.fit(pins); }, [map, where]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { map?.setDraft(draft); }, [map, draft]);
  useEffect(() => {
    wrap.current?.querySelectorAll<HTMLElement>('.map-pin').forEach((el) => { const on = el.dataset.id === String(selected); el.classList.toggle('on', on); el.setAttribute('aria-pressed', String(on)); });
  }, [map, selected, pins]);
  useEffect(() => { const p = pins.find((x) => x.id === selected); if (map && p) map.fly(p.lat, p.lng, 15); }, [map, selected]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={`land-map${placing ? ' placing' : ''}`}>
      <div ref={wrap} className="land-map-wrap" role="region" aria-label="Map of lands" />
      {note && <p className="map-note" role="status">{note}</p>}
    </div>
  );
}
