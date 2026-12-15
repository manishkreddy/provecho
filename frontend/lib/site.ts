import type { Metadata } from 'next';

/** Public URL of the site, e.g. https://provecho-mu.vercel.app or a custom domain. */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000')
).replace(/\/$/, '');

export const SITE_NAME = 'Provecho';
export const DEFAULT_TITLE = 'Provecho — Bringing Surplus Food to Every Table';
export const DEFAULT_DESCRIPTION =
  'Connect surplus food with verified shelters, NGOs, and communities who need it. Quick, safe, and accessible food redistribution.';

/** 1200×630 link-preview banner (public/og-image.jpg). */
export const OG_IMAGE = { url: '/og-image.jpg', width: 1200, height: 630, alt: 'Provecho: bringing surplus food to every table' };

/**
 * Title, description, canonical link and link-preview tags for one page.
 * `title` is the short page name; the layout adds "· Provecho" after it.
 */
export function pageMeta(
  path: string,
  title: string,
  description: string,
  opts: { image?: string; noIndex?: boolean; absoluteTitle?: boolean } = {},
): Metadata {
  const fullTitle = opts.absoluteTitle ? title : `${title} · ${SITE_NAME}`;
  const images = opts.image ? [{ url: opts.image, alt: title }] : [OG_IMAGE];
  return {
    title: opts.absoluteTitle ? { absolute: title } : title,
    description,
    ...(opts.noIndex ? {} : { alternates: { canonical: path } }),
    openGraph: {
      type: 'website',
      siteName: SITE_NAME,
      locale: 'en_IN',
      url: path,
      title: fullTitle,
      description,
      images,
    },
    twitter: { card: 'summary_large_image', title: fullTitle, description, images: images.map((i) => i.url) },
    ...(opts.noIndex ? { robots: { index: false, follow: true } } : {}),
  };
}

/** Short plain-text summary for a meta description: one line, at most `max` characters. */
export function clip(text: string | null | undefined, max = 155): string {
  const s = (text ?? '').replace(/\s+/g, ' ').trim();
  return s.length <= max ? s : `${s.slice(0, max - 1).replace(/\s+\S*$/, '')}…`;
}

/**
 * Fetches public API data for page titles. Gives up after 4 s (the free API can be asleep).
 * Returns 'missing' when the API says the item doesn't exist, and null when it couldn't be asked.
 */
export async function fetchPublic<T>(path: string): Promise<T | null | 'missing'> {
  const base = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';
  try {
    const res = await fetch(`${base}${path}`, { next: { revalidate: 300 }, signal: AbortSignal.timeout(4000) });
    if (res.status === 404 || res.status === 400) return 'missing';
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}
