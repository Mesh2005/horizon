/** "Chrome on Windows": what a person recognises, from what the browser says about itself. */
export function deviceName(ua: string | null): string {
  const s = ua || '';
  const app = /Edg/.test(s) ? 'Edge' : /OPR|Opera/.test(s) ? 'Opera' : /SamsungBrowser/.test(s) ? 'Samsung browser' : /Firefox|FxiOS/.test(s) ? 'Firefox' : /Chrome|CriOS/.test(s) ? 'Chrome' : /Safari/.test(s) ? 'Safari' : 'A browser';
  const on = /iPhone/.test(s) ? 'iPhone' : /iPad/.test(s) ? 'iPad' : /Android/.test(s) ? 'an Android phone' : /Windows/.test(s) ? 'Windows' : /Mac OS/.test(s) ? 'Mac' : /Linux/.test(s) ? 'Linux' : '';
  return on ? `${app} on ${on}` : app;
}
