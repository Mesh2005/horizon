// Reads what staff paste into "Google Maps link". Only text work, nothing here goes online.

export interface LatLng { lat: number; lng: number }

/** Sri Lanka only: anything else is a wrong link or swapped numbers. */
export const inSriLanka = (lat: number, lng: number) => lat > 5.7 && lat < 10 && lng > 79.3 && lng < 82.1;
const place = (lat: number, lng: number): LatLng | null => (inSriLanka(lat, lng) ? { lat, lng } : null);

const NUM = '(-?\\d{1,3}\\.\\d+)';
const pair = (before: string) => new RegExp(`${before}${NUM},[\\s+]*${NUM}`);
const MARKED = [new RegExp(`!3d${NUM}!4d${NUM}`), pair('[?&](?:q|query|ll|destination|center)=(?:loc:)?'), pair('/(?:search|place|dir)/')];
const VIEW = [pair('@'), pair('[?&]sll=')];

function firstPair(s: string, patterns: RegExp[]): LatLng | null {
  for (const p of patterns) { const m = s.match(p), at = m && place(+m[1], +m[2]); if (at) return at; }
  return null;
}

/** 7°29'07.1"N 80°19'00.5"E, the way Google writes a dropped pin. */
function fromDegrees(s: string): LatLng | null {
  const part = `(\\d{1,3})°(\\d{1,2})['′](\\d{1,2}(?:\\.\\d+)?)["″]`;
  const m = s.match(new RegExp(`${part}N[\\s+,]*${part}E`));
  return m && place(+m[1] + +m[2] / 60 + +m[3] / 3600, +m[4] + +m[5] / 60 + +m[6] / 3600);
}

const DIGITS = '23456789CFGHJMPQRVWX';
const KURUNEGALA: LatLng = { lat: 7.4863, lng: 80.3623 };
/** A plus code such as "F82W+94H, Kurunegala". The short form only makes sense next to a known place, so without one it is not guessed. */
function fromPlusCode(s: string, near: LatLng | null): LatLng | null {
  const m = s.toUpperCase().match(new RegExp(`(?:^|[^A-Z0-9])([${DIGITS}]{4})?([${DIGITS}]{4})\\+([${DIGITS}]{2})([${DIGITS}])?(?![A-Z0-9])`));
  if (!m) return null;
  const n = (c: string) => DIGITS.indexOf(c), [, area, a, b, c] = m;
  // Position inside a square of one degree; the last letter splits its small box into 5 rows and 4 columns
  let lat = n(a[0]) / 20 + n(a[2]) / 400 + n(b[0]) / 8000, lng = n(a[1]) / 20 + n(a[3]) / 400 + n(b[1]) / 8000;
  if (c) { lat += (Math.floor(n(c) / 4) + 0.5) / 40000; lng += ((n(c) % 4) + 0.5) / 32000; } else { lat += 1 / 16000; lng += 1 / 16000; }
  if (area) return place(n(area[0]) * 20 + n(area[2]) - 90 + lat, n(area[1]) * 20 + n(area[3]) - 180 + lng);
  const from = near ?? (/kurunegala/i.test(s) ? KURUNEGALA : null);
  return from && place(lat + Math.round(from.lat - lat), lng + Math.round(from.lng - lng));
}

/** The spot a link points to. `exact` is false when the link only says which part of the map was on the screen. */
export function readLatLng(link: string): (LatLng & { exact: boolean }) | null {
  let s = link;
  try { s = decodeURIComponent(link); } catch { /* keep as it is */ }
  const view = firstPair(s, VIEW), at = firstPair(s, MARKED) ?? fromDegrees(s) ?? fromPlusCode(s, view);
  return at ? { ...at, exact: true } : view && { ...view, exact: false };
}

/** The link in what was pasted. Phones often share the name of the place together with the link, and some staff paste only the numbers. */
export function mapsLink(v: unknown): string | null {
  const s = String(v ?? '').trim();
  const url = s.match(/https?:\/\/\S+/i)?.[0] ?? s.match(/(?:maps\.app\.goo\.gl|goo\.gl\/maps|(?:www\.|maps\.)?google\.(?:com|lk)\/maps)\S*/i)?.[0].replace(/^/, 'https://');
  if (url) return url.slice(0, 2000);
  const m = s.match(/^\(?(-?\d{1,3}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)\)?$/);
  return m ? `https://www.google.com/maps?q=${m[1]},${m[2]}` : null;
}
