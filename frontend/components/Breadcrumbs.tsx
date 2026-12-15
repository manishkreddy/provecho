'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronRight } from 'lucide-react';
import { useApp } from './AppContext';
import { usePageSeed } from './PageSeed';
import { tr } from '@/services/i18n-labels';
import { SITE_URL } from '@/lib/site';

/** Page names for the breadcrumb trail. Only paths listed here (or matched below) show a trail. */
const LABELS: Record<string, string> = {
  '/find-food': 'Find Food',
  '/donate': 'Donate Food',
  '/donors': 'Donors',
  '/how-it-works': 'How It Works',
  '/delivery-fund': 'Costs & Delivery Fund',
  '/contact': 'Contact',
  '/privacy': 'Privacy Policy',
  '/terms': 'Terms of Use',
  '/cookies': 'Cookie & Storage Policy',
  '/refunds': 'Payments & Refunds',
  '/login': 'Sign in',
  '/auth/login': 'Sign in',
  '/notifications': 'Notifications',
  '/dashboard/account': 'Your account',
  '/dashboard/admin': 'Admin',
  '/dashboard/donor': 'Donor dashboard',
  '/dashboard/donor/profile': 'Donor profile',
  '/dashboard/donor/report': 'Impact report',
  '/dashboard/receiver': 'Receiver dashboard',
  '/dashboard/receiver/organisation': 'Organisation',
  '/dashboard/volunteer': 'Volunteer dashboard',
};

type Crumb = { href: string; label: string };

/** Home › … › current page. Null when the page has no trail (home, unknown pages). */
export function breadcrumbTrail(pathname: string, heading?: string): Crumb[] | null {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (path === '/') return null;
  const home: Crumb = { href: '/', label: 'Home' };
  const food = path.match(/^\/food\/([^/]+)$/);
  if (food) return [home, { href: '/find-food', label: LABELS['/find-food'] }, { href: path, label: heading || 'Food listing' }];
  const donor = path.match(/^\/donors\/([^/]+)$/);
  if (donor) return [home, { href: '/donors', label: LABELS['/donors'] }, { href: path, label: heading || 'Donor profile' }];
  if (!LABELS[path]) return null;
  const trail: Crumb[] = [home];
  const parts = path.split('/').filter(Boolean);
  for (let i = 1; i <= parts.length; i++) {
    const href = '/' + parts.slice(0, i).join('/');
    if (LABELS[href]) trail.push({ href, label: LABELS[href] });
  }
  return trail;
}

export function Breadcrumbs() {
  const pathname = usePathname() || '/';
  const seed = usePageSeed();
  const { lang } = useApp();
  const trail = breadcrumbTrail(pathname, seed?.heading);
  if (!trail) return null;

  const structured = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: trail.map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: c.label,
      item: `${SITE_URL}${c.href === '/' ? '' : c.href}`,
    })),
  };
  // Translated where a translation exists; the page title from the server stays as it is.
  const label = (c: Crumb, i: number) => (seed?.heading && i === trail.length - 1 ? c.label : tr(lang, c.label));

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structured).replace(/</g, '\\u003c') }}
      />
      <nav aria-label="Breadcrumb" className="no-print w-full max-w-[1400px] mx-auto px-[4%] pt-5 -mb-2">
        <ol className="flex flex-wrap items-center gap-1 text-sm text-provecho-muted">
          {trail.map((c, i) => {
            const last = i === trail.length - 1;
            return (
              <li key={c.href} className="flex items-center gap-1 min-w-0">
                {i > 0 && <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                {last ? (
                  <span aria-current="page" className="font-semibold text-provecho-text truncate max-w-[40ch]">
                    {label(c, i)}
                  </span>
                ) : (
                  <Link href={c.href} className="hover:text-provecho-primary hover:underline underline-offset-4">
                    {label(c, i)}
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
    </>
  );
}
