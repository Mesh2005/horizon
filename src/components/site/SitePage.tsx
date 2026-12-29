import type { ReactNode } from 'react';
import type { PublicLand, Settings } from '@/lib/types';
import Arrivals from './Arrivals';
import { waNumber } from './contact';
import { FloatingButtons } from './Effects';
import Footer from './Footer';
import Nav from './Nav';
import SiteProvider, { type Filters, type LeadKind } from './SiteProvider';

/** The frame around every page of the website: menu, content, footer and contact buttons. */
export default function SitePage({ settings, lands = [], filters, tab, children }: { settings: Settings; lands?: PublicLand[]; filters?: Partial<Filters>; tab?: LeadKind; children: ReactNode }) {
  return (
    <SiteProvider key={JSON.stringify([filters, tab])} lands={lands} initial={filters} startTab={tab}>
      <Nav company={settings.company_name} />
      <main>{children}</main>
      <Footer settings={settings} />
      <FloatingButtons phone={settings.phone} wa={waNumber(settings)} />
      <Arrivals />
    </SiteProvider>
  );
}
