import type { Metadata } from 'next';
import { pageMeta } from '@/lib/site';

export const metadata: Metadata = pageMeta(
  '/delivery-fund',
  'Costs and the community delivery fund',
  'How Provecho shares packaging and delivery costs fairly between donors and receivers, and how the community delivery fund helps.',
);

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
