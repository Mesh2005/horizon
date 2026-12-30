import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DEFAULT_SETTINGS, getSettings } from '@/lib/db';
import { getShare, sharedLands } from '@/lib/shares';
import { phones, publicMoney, sizeLabel, waLink } from '@/lib/util';
import { fmtDate } from '@/lib/util';
import { NoPhoto } from '@/components/site/icons';
import SitePage from '@/components/site/SitePage';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Lands for you | Horizon', robots: { index: false, follow: false } };

/** The private page staff make for one buyer. */
export default async function ListPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params, share = await getShare(token);
  if (!share) notFound();
  const [lands, settings] = await Promise.all([sharedLands(share.lands, token), getSettings().catch(() => DEFAULT_SETTINGS)]);
  const phone = phones(settings.phone)[0];
  return (
    <SitePage settings={settings}>
      <section className="chosen wrap">
        <h1>Lands for {share.buyer.split(' ')[0]}</h1>
        <p>We chose {lands.length === 1 ? 'this land' : `these ${lands.length} lands`} for you. This page works until {fmtDate(new Date(share.until).toISOString().slice(0, 10))}.</p>
        {!lands.length && <p>These lands are no longer available. Please call us for new ones.</p>}
        {lands.map((l) => {
          const facts = ([['Size', l.perches && sizeLabel(l.perches)], ['Per perch', l.price_per_perch && publicMoney(l.price_per_perch)], ['Road', l.road], ['Type', l.property_type], ['Deed', l.deed_type], ['Distance', l.distance_km != null && `${l.distance_km} km from Kurunegala`]] as [string, string | null | false][]).filter(([, v]) => v);
          const wa = waLink(settings.whatsapp || phone, `Hello, I am interested in ${l.code}. Can I visit it?`);
          return <article key={l.code} className="chosen-land">
            <div className="chosen-pics">{l.photos.length ? l.photos.slice(0, 4).map((p) => <a key={p} href={p} target="_blank" rel="noopener"><img src={`${p}&w=1000`} alt={l.title} loading="lazy" /></a>) : <div className="placeholder"><NoPhoto /></div>}</div>
            <div className="chosen-text"><h2>{l.title}</h2>
              <p className="chosen-price">{publicMoney(l.total_price)}{l.negotiable && ' (negotiable)'}</p>
              <dl>{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
              {l.selling_points.length > 0 && <p>{l.selling_points.join(', ')}</p>}
              {l.description && <p>{l.description}</p>}
              <p className="chosen-act">{wa && <a href={wa} target="_blank" rel="noopener">Ask about {l.code} on WhatsApp</a>}{phone && <a href={`tel:${phone.replace(/\s/g, '')}`}>Call {phone}</a>}</p></div>
          </article>;
        })}
      </section>
    </SitePage>
  );
}
