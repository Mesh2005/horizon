import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Three separate root layouts (website, office, field app) need one shared 404 page.
  experimental: { globalNotFound: true },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'same-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Permissions-Policy', value: 'geolocation=(self), camera=(self)' },
        ],
      },
      { source: '/(admin|field|partner|print|list)/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] },
      // Map services only answer when they can see which site asks. They get the address of the site, never the page.
      { source: '/admin/:path*', headers: [{ key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' }] },
      // The scroll film never changes: a new version gets a new folder number.
      { source: '/film/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      // Lets the field app's offline helper look after /field and every page under it.
      { source: '/field/sw.js', headers: [{ key: 'Service-Worker-Allowed', value: '/field' }, { key: 'Cache-Control', value: 'no-cache' }] },
    ];
  },
};

export default nextConfig;
