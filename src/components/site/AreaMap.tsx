'use client';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef, useState } from 'react';
import { HOME } from '@/lib/client/maps';
import { isReduced } from '@/lib/client/motion';

/** The area of a land as a circle. It only ever receives a rounded position, so it cannot show the exact place. */
export default function AreaMap({ lat, lng, label }: { lat: number; lng: number; label: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let gone = false, raf = 0, map: import('leaflet').Map | null = null;
    const arrive = new IntersectionObserver(([e]) => { if (e.isIntersecting && map) { arrive.disconnect(); fly?.(); } }, { threshold: 0.5 });
    let fly: (() => void) | null = null;
    // Loads only when the visitor gets near it, to keep the page light on mobile data
    const io = new IntersectionObserver(async ([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      try {
        const L = (await import('leaflet')).default;
        if (gone || !box.current) return;
        map = L.map(box.current, { center: isReduced() ? [lat, lng] : [HOME.lat, HOME.lng], zoom: isReduced() ? 13 : 11, scrollWheelZoom: false, dragging: !L.Browser.mobile });
        map.attributionControl.setPrefix(false);
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 15, referrerPolicy: 'strict-origin-when-cross-origin', attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
        }).addTo(map);
        const circle = L.circle([lat, lng], { radius: isReduced() ? 1000 : 1, color: '#17603a', weight: 3, fillColor: '#82f108', fillOpacity: 0.28, interactive: false }).addTo(map);
        if (isReduced()) return;
        // Starts over Kurunegala town, then travels to the area, where the circle opens
        const m = map;
        fly = () => {
          m.once('moveend', () => {
            const start = performance.now();
            const grow = (t: number) => { const p = Math.min(1, Math.max(0, (t - start) / 900)); circle.setRadius(1000 * (1 - (1 - p) ** 3) + 1); if (p < 1) raf = requestAnimationFrame(grow); };
            raf = requestAnimationFrame(grow);
          });
          m.flyTo([lat, lng], 13, { duration: 2.2 });
        };
        arrive.observe(box.current);
      } catch { if (!gone) setFailed(true); }
    }, { rootMargin: '300px' });
    io.observe(box.current!);
    return () => { gone = true; cancelAnimationFrame(raf); arrive.disconnect(); io.disconnect(); map?.remove(); };
  }, [lat, lng]);
  return failed ? <p className="land-small">The map could not load. Check your internet connection.</p>
    : <div ref={box} className="area-map" role="region" aria-label={label} />;
}
