import { Words } from './Heading';

/** Pictures in public/home. Each has a smaller `-m` version for phones. */
export const Picture = ({ name, sizes = '100vw', first = false }: { name: 'buy' | 'sell' | 'house' | 'road'; sizes?: string; first?: boolean }) => (
  <img src={`/home/${name}.webp`} srcSet={`/home/${name}-m.webp 1000w, /home/${name}.webp 1800w`} sizes={sizes} alt="" {...(first ? { fetchPriority: 'high' as const } : { loading: 'lazy' as const })} />
);

/** Top of every page except the home page. */
export default function Banner({ picture, title, children }: { picture: 'buy' | 'sell' | 'house' | 'road'; title: string; children: string }) {
  return (
    <section className={`banner banner-${picture}`}>
      <Picture name={picture} first />
      <div className="wrap"><h1 className="rise first"><Words>{title}</Words></h1><p>{children}</p></div>
    </section>
  );
}
