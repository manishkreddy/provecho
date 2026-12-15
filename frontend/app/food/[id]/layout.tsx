import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { PageSeedProvider } from '@/components/PageSeed';
import { demoListingDetail } from '@/lib/listings';
import { clip, fetchPublic, pageMeta } from '@/lib/site';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The public listing, or a demo card, for titles and headings. Shows the 404 page when the
 * listing doesn't exist; null when the API couldn't be asked in time (the page then loads it itself).
 */
const getListing = cache(async (id: string): Promise<Record<string, any> | null> => {
  const demo = demoListingDetail(id);
  if (demo) return demo;
  if (!UUID.test(id)) notFound();
  const l = await fetchPublic<Record<string, any>>(`/listings/${id}`);
  if (l === 'missing') notFound();
  return l;
});

function summary(l: Record<string, any>): string {
  const qty = l.available_quantity ? `${l.available_quantity} ${l.quantity_unit ?? ''}`.trim() : null;
  const where = l.approximate_area || l.city;
  const facts = [qty && `${qty} available`, where && `near ${where}`].filter(Boolean).join(' ');
  const lead = facts ? `${l.category_name ? `${l.category_name}: ` : ''}${facts}.` : '';
  return clip(`${lead} ${l.description ?? ''} Verified NGOs and shelters can request it on Provecho.`);
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const l = await getListing(id);
  if (!l) {
    return pageMeta(`/food/${id}`, 'Surplus food listing', 'A surplus food listing on Provecho. Verified NGOs and shelters can request it for pickup or delivery.');
  }
  const image = Array.isArray(l.image_urls) && typeof l.image_urls[0] === 'string' ? l.image_urls[0] : undefined;
  const meta = pageMeta(`/food/${id}`, l.title, summary(l), { image, noIndex: Boolean(l.is_demo) });
  return meta;
}

export default async function Layout({ params, children }: { params: Promise<{ id: string }>; children: React.ReactNode }) {
  const { id } = await params;
  const l = await getListing(id);
  return <PageSeedProvider seed={l ? { heading: l.title, summary: summary(l) } : null}>{children}</PageSeedProvider>;
}
