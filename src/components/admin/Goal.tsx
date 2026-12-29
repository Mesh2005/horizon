/** "12 of 40" with a bar. Without a target it is only the number. */
export default function Goal({ n, of }: { n: number; of: number }) {
  return <div className={`goal${of && n >= of ? ' met' : ''}`}><span><b>{n}</b>{of ? ` of ${of}` : ''}</span>{of > 0 && <div className="meter"><i style={{ width: `${Math.min(100, (n / of) * 100)}%` }} /></div>}</div>;
}
