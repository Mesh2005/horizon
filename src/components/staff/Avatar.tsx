/** A person's picture, or the first letter of the name. */
export default function Avatar({ name, src, size = 40 }: { name: string; src?: string | null; size?: number }) {
  const box = { width: size, height: size, fontSize: size * 0.42 };
  return src ? <img className="avatar" src={src} alt="" style={{ ...box, objectFit: 'cover' }} /> : <span className="avatar" style={box} aria-hidden="true">{(name.trim()[0] || '?').toUpperCase()}</span>;
}
