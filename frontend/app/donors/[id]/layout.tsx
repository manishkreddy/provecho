import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { PageSeedProvider } from '@/components/PageSeed';
import { clip, fetchPublic, pageMeta } from '@/lib/site';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The public donor profile. Shows the 404 page when it doesn't exist; null when the API is slow. */
const getDonor = cache(async (id: string): Promise<Record<string, any> | null> => {
  if (!UUID.test(id)) notFound();
  const p = await fetchPublic<Record<string, any>>(`/donors/${id}`);
  if (p === 'missing') notFound();
  return p;
});

function summary(p: Record<string, any>): string {
  const where = [p.public_area, p.city].filter(Boolean).join(', ');
  const lead = `${p.display_name} shares surplus food on Provecho${where ? ` from ${where}` : ''}.`;
  return clip(`${lead} ${p.about ?? ''}`);
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const p = await getDonor(id);
  if (!p) return pageMeta(`/donors/${id}`, 'Food donor', 'A food donor sharing surplus food with verified NGOs and shelters on Provecho.');
  return pageMeta(`/donors/${id}`, p.display_name, summary(p));
}

export default async function Layout({ params, children }: { params: Promise<{ id: string }>; children: React.ReactNode }) {
  const { id } = await params;
  const p = await getDonor(id);
  return <PageSeedProvider seed={p ? { heading: p.display_name, summary: summary(p) } : null}>{children}</PageSeedProvider>;
}
