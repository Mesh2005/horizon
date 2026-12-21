'use client';
// One small map interface with two engines: Google Maps (when the office has a key) and the free OpenStreetMap.

export interface MapPin { id: number; lat: number; lng: number; label: string; kind: string; title: string }
export interface MapEngine {
  setPins: (pins: MapPin[], onPick: (id: number) => void) => void;
  /** The spot being chosen for a land, or null. */
  setDraft: (at: { lat: number; lng: number } | null) => void;
  fit: (pts: { lat: number; lng: number }[]) => void;
  fly: (lat: number, lng: number, zoom?: number) => void;
  onClick: (cb: (lat: number, lng: number) => void) => void;
  destroy: () => void;
}
export const HOME = { lat: 7.4863, lng: 80.3623, zoom: 12 };
const calm = () => document.documentElement.dataset.motion === 'reduced';

function pinEl(p: MapPin, onPick: (id: number) => void) {
  const el = document.createElement('button');
  el.type = 'button'; el.className = `map-pin is-${p.kind}`; el.dataset.id = String(p.id); el.title = p.title;
  el.setAttribute('aria-label', p.title); el.textContent = p.label;
  el.onclick = () => onPick(p.id);
  return el;
}
function draftEl() { const el = document.createElement('div'); el.className = 'map-draft'; return el; }

export async function freeMap(box: HTMLElement): Promise<MapEngine> {
  const L = (await import('leaflet')).default;
  const map = L.map(box, { center: [HOME.lat, HOME.lng], zoom: HOME.zoom, zoomControl: false });
  L.control.zoom({ position: 'bottomright' }).addTo(map);
  map.attributionControl.setPrefix(false);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, referrerPolicy: 'strict-origin-when-cross-origin', attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
  }).addTo(map);
  const layer = L.layerGroup().addTo(map);
  let draft: import('leaflet').Marker | null = null;
  const put = (el: HTMLElement, lat: number, lng: number) => {
    L.DomEvent.disableClickPropagation(el);
    return L.marker([lat, lng], { icon: L.divIcon({ html: el, className: 'map-spot', iconSize: [0, 0] }), interactive: false, keyboard: false });
  };
  const ro = new ResizeObserver(() => map.invalidateSize()); ro.observe(box);
  return {
    setPins: (pins, onPick) => { layer.clearLayers(); pins.forEach((p) => put(pinEl(p, onPick), p.lat, p.lng).addTo(layer)); },
    setDraft: (at) => { draft?.remove(); draft = at ? put(draftEl(), at.lat, at.lng).addTo(map) : null; },
    fit: (pts) => { if (pts.length) map.fitBounds(L.latLngBounds(pts.map((p) => [p.lat, p.lng])), { padding: [70, 70], maxZoom: 14, animate: !calm() }); },
    fly: (lat, lng, zoom = 16) => { const z = Math.max(map.getZoom(), zoom); if (calm()) map.setView([lat, lng], z); else map.flyTo([lat, lng], z, { duration: 0.9 }); },
    onClick: (cb) => { map.on('click', (e) => cb(e.latlng.lat, e.latlng.lng)); },
    destroy: () => { ro.disconnect(); map.remove(); },
  };
}

/* eslint-disable @typescript-eslint/no-explicit-any */
let loading: Promise<any> | null = null;
/** Loads Google's own map code once. Rejects when it cannot be reached; `refused` runs when Google does not accept the key. */
function loadGoogle(key: string, refused: () => void): Promise<any> {
  const w = window as any;
  w.gm_authFailure = refused;
  if (w.google?.maps?.Map) return Promise.resolve(w.google.maps);
  return (loading ||= new Promise((done, fail) => {
    w.__hzMap = () => done(w.google.maps);
    const s = document.createElement('script');
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=quarterly&loading=async&region=LK&language=en&callback=__hzMap`;
    s.async = true; s.referrerPolicy = 'strict-origin-when-cross-origin';
    s.onerror = () => { loading = null; s.remove(); fail(new Error('Google Maps did not load')); };
    document.head.append(s);
  }));
}

export async function googleMap(box: HTMLElement, key: string, refused: () => void): Promise<MapEngine> {
  const g = await loadGoogle(key, refused);
  const map = new g.Map(box, {
    center: { lat: HOME.lat, lng: HOME.lng }, zoom: HOME.zoom, streetViewControl: false, fullscreenControl: false, clickableIcons: false, gestureHandling: 'greedy',
    mapTypeControl: true, mapTypeControlOptions: { position: g.ControlPosition.TOP_RIGHT, mapTypeIds: ['roadmap', 'hybrid'] },
  });
  // Google's own pins cannot show our price labels, so each pin is a small overlay
  class Spot extends g.OverlayView {
    el: HTMLElement; at: { lat: number; lng: number };
    constructor(el: HTMLElement, at: { lat: number; lng: number }) { super(); this.el = el; this.at = { lat: at.lat, lng: at.lng }; (this as any).setMap(map); }
    onAdd() { g.OverlayView.preventMapHitsFrom(this.el); (this as any).getPanes().overlayMouseTarget.append(this.el); }
    draw() { const p = (this as any).getProjection()?.fromLatLngToDivPixel(new g.LatLng(this.at)); if (p) { this.el.style.left = `${p.x}px`; this.el.style.top = `${p.y}px`; } }
    onRemove() { this.el.remove(); }
  }
  let spots: any[] = [], draft: any = null;
  return {
    setPins: (pins, onPick) => { spots.forEach((s) => s.setMap(null)); spots = pins.map((p) => new Spot(pinEl(p, onPick), p)); },
    setDraft: (at) => { draft?.setMap(null); draft = at ? new Spot(draftEl(), at) : null; },
    fit: (pts) => {
      if (!pts.length) return;
      const b = new g.LatLngBounds(); pts.forEach((p) => b.extend({ lat: p.lat, lng: p.lng })); map.fitBounds(b, 70);
      g.event.addListenerOnce(map, 'idle', () => { if (map.getZoom() > 14) map.setZoom(14); });
    },
    fly: (lat, lng, zoom = 16) => { if (map.getZoom() < zoom) map.setZoom(zoom); map.panTo({ lat, lng }); },
    onClick: (cb) => { map.addListener('click', (e: any) => cb(e.latLng.lat(), e.latLng.lng())); },
    destroy: () => { spots.forEach((s) => s.setMap(null)); draft?.setMap(null); g.event.clearInstanceListeners(map); box.replaceChildren(); },
  };
}
