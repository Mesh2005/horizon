const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
function small(n: number): string {
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : '');
  return `${ONES[Math.floor(n / 100)]} hundred${n % 100 ? ` and ${small(n % 100)}` : ''}`;
}
/** 1250000 → "One million two hundred and fifty thousand rupees only". */
export function rupeesInWords(amount: number): string {
  let n = Math.round(amount);
  if (!n) return 'Zero rupees only';
  const parts: string[] = [];
  for (const [size, name] of [[1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand']] as const) { const k = Math.floor(n / size); if (k) { parts.push(`${small(k)} ${name}`); n %= size; } }
  if (n) parts.push(n < 100 && parts.length ? `and ${small(n)}` : small(n));
  const s = parts.join(' ');
  return `${s[0].toUpperCase()}${s.slice(1)} rupees only`;
}
