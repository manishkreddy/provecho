import type { Metadata } from 'next';
import { HomePage } from '@/components/HomePage';
import { JsonLd } from '@/components/JsonLd';
import { DEFAULT_DESCRIPTION, DEFAULT_TITLE, SITE_NAME, SITE_URL, pageMeta } from '@/lib/site';

export const metadata: Metadata = pageMeta('/', DEFAULT_TITLE, DEFAULT_DESCRIPTION, { absoluteTitle: true });

const structuredData = [
  {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${SITE_URL}/#organization`,
    name: SITE_NAME,
    url: SITE_URL,
    logo: `${SITE_URL}/icon-512.png`,
    description: DEFAULT_DESCRIPTION,
    slogan: 'Bringing Surplus Food to Every Table',
    areaServed: { '@type': 'City', name: 'Bengaluru' },
    contactPoint: [{ '@type': 'ContactPoint', contactType: 'customer support', url: `${SITE_URL}/contact`, availableLanguage: ['English', 'Kannada', 'Hindi'] }],
  },
  {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE_URL}/#website`,
    name: SITE_NAME,
    url: SITE_URL,
    inLanguage: ['en-IN', 'kn-IN', 'hi-IN'],
    publisher: { '@id': `${SITE_URL}/#organization` },
  },
];

export default function Page() {
  return (
    <>
      <JsonLd data={structuredData} />
      <HomePage />
    </>
  );
}
