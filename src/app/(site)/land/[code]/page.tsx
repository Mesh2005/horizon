import { cache } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getSettings } from '@/lib/db';
import { publicLand } from '@/lib/publicLand';
import { publicMoney, sizeLabel } from '@/lib/util';
import Nav from '@/components/site/Nav';
import Footer from '@/components/site/Footer';
import Gallery from '@/components/site/Gallery';
import InterestForm from '@/components/site/InterestForm';
import { FloatingButtons } from '@/components/site/Effects';
import CountView from '@/components/site/CountView';
import { waNumber } from '@/components/site/contact';
import { PinIcon, RoadIcon } from '@/components/site/icons';

export const dynamic = 'force-dynamic';
/** The title and the page both need the land: read it once per visit. */
const load = cache((code: string) => publicLand(decodeURIComponent(code)));
type Props = { params: Promise<{ code: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const l = await load((await params).code);
  return {
    title: l ? `${l.title} — Horizon` : 'Property not available — Horizon',
    description: l ? `${publicMoney(l.total_price)} · ${sizeLabel(l.perches, true)} · ${l.road || 'Kurunegala'}` : undefined,
  };
}

const Fact = ({ k, v }: { k: string; v: string | null | undefined }) => (v ? <div className="fact"><small>{k}</small><b>{v}</b></div> : null);

export default async function LandPage({ params }: Props) {
  const [settings, l] = await Promise.all([getSettings(), load((await params).code)]);

  return (
    <>
      <Nav company={settings.company_name} solid home={false} />
      <main>
        {!l ? (
          <div className="wrap detail-top"><div className="empty">
            <h3>This property is no longer available.</h3>
            <p>It may have been sold. See what else is available.</p>
            <Link className="btn btn-green" href="/#listings">View all properties</Link>
          </div></div>
        ) : (
          <>
            <CountView code={l.code} />
            <div className="wrap detail-top">
              <div className="crumbs"><Link href="/#listings">← All properties</Link> · Ref {l.code}</div>
              <div className="detail-title">
                <div><h1>{l.title}</h1>
                  <div className="meta">
                    {l.town && <span><PinIcon />{l.town}{l.city ? ', ' + l.city : ''}</span>}
                    {l.road && <span><RoadIcon />{l.road}</span>}
                  </div></div>
                <div style={{ textAlign: 'right' }}>
                  <div className="detail-price">{publicMoney(l.total_price)}</div>
                  {l.price_per_perch ? <div style={{ color: 'var(--muted)', fontWeight: 600 }}>{publicMoney(l.price_per_perch)} per perch</div> : null}
                </div>
              </div>
            </div>
            <div className="wrap reveal"><Gallery photos={l.photos} code={l.code} size={l.perches ? sizeLabel(l.perches, true) : undefined} /></div>
            <div className="wrap detail-body">
              <div>
                <div className="facts reveal">
                  <Fact k="Size" v={sizeLabel(l.perches, true)} /><Fact k="Type" v={l.property_type} /><Fact k="Deed" v={l.deed_type} />
                  <Fact k="Road" v={l.road} /><Fact k="To Kurunegala town" v={l.distance_km != null ? l.distance_km + ' km' : ''} /><Fact k="Status" v={l.status} />
                </div>
                {l.description && <><h2 style={{ fontSize: '1.8rem' }}>About this property</h2><p style={{ whiteSpace: 'pre-line', color: 'var(--ink-2)' }}>{l.description}</p></>}
                {l.selling_points.length > 0 && <><h2 style={{ fontSize: '1.8rem' }}>Highlights</h2><ul className="points">{l.selling_points.map((p) => <li key={p}>{p}</li>)}</ul></>}
              </div>
              <aside><div className="sticky-card">
                <h3>Interested in this property?</h3>
                <p style={{ color: 'var(--muted)', margin: '0 0 18px' }}>Leave your number — we will share full details and arrange a site visit.</p>
                <InterestForm code={l.code} />
              </div></aside>
            </div>
          </>
        )}
      </main>
      <Footer settings={settings} home={false} />
      <FloatingButtons phone={settings.phone} wa={waNumber(settings)} home={false} />
    </>
  );
}
