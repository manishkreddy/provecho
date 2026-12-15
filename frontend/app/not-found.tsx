import type { Metadata } from 'next';
import Link from 'next/link';
import { Search, HandHeart, HelpCircle, Mail } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';

export const metadata: Metadata = {
  title: 'Page not found',
  description: 'This page could not be found on Provecho.',
};

const LINKS = [
  { href: '/find-food', label: 'Find food near you', Icon: Search },
  { href: '/donate', label: 'Donate surplus food', Icon: HandHeart },
  { href: '/how-it-works', label: 'How Provecho works', Icon: HelpCircle },
  { href: '/contact', label: 'Contact the team', Icon: Mail },
];

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 w-full max-w-3xl mx-auto px-[4%] pt-16 pb-10 space-y-8 text-center">
        <p className="font-display text-[clamp(4rem,12vw,7rem)] leading-none text-provecho-primary" aria-hidden="true">
          404
        </p>
        <div className="space-y-3">
          <h1 className="text-[clamp(2rem,4vw,2.8rem)] text-provecho-text">We couldn&apos;t find that page</h1>
          <p className="text-lg text-provecho-muted max-w-[48ch] mx-auto">
            The link may be old, or the food listing may have been picked up already. These pages might help:
          </p>
        </div>
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
          {LINKS.map(({ href, label, Icon }) => (
            <li key={href}>
              <Link href={href} className="card flex items-center gap-3 p-4 font-semibold text-provecho-text hover:border-provecho-primary hover:text-provecho-primary transition-colors">
                <Icon className="w-5 h-5 text-provecho-primary shrink-0" aria-hidden="true" />
                {label}
              </Link>
            </li>
          ))}
        </ul>
        <Link href="/" className="btn-primary inline-flex">
          Back to the home page
        </Link>
      </main>
      <Footer />
    </div>
  );
}
