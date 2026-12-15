import type { MetadataRoute } from 'next';

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : 'http://localhost:3000');

export default function sitemap(): MetadataRoute.Sitemap {
  return ['', '/find-food', '/donate', '/donors', '/how-it-works', '/delivery-fund', '/contact', '/login', '/privacy', '/terms', '/cookies', '/refunds'].map((path) => ({
    url: `${siteUrl}${path}`,
    lastModified: process.env.NEXT_PUBLIC_BUILD_DATE,
    changeFrequency: 'weekly',
    priority: path === '' ? 1 : 0.6,
  }));
}
