'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Breadcrumbs } from './Breadcrumbs';
import { Menu, X } from 'lucide-react';
import { InstallAppButton } from './InstallAppButton';
import { useApp, FontScale } from './AppContext';
import { BrandMark } from './BrandMark';
import { LanguageCode } from '@/services/i18n';
import { ThemeToggle } from './ThemeToggle';
import { SiteSearch } from './SiteSearch';
import { NotificationBell } from './NotificationBell';
import { AccountMenu } from './AccountMenu';

const LANGS: { code: LanguageCode; label: string; name: string }[] = [
  { code: 'en', label: 'EN', name: 'English' },
  { code: 'kn', label: 'ಕನ್ನಡ', name: 'Kannada' },
  { code: 'hi', label: 'हिन्दी', name: 'Hindi' },
];

const SIZES: { scale: FontScale; label: string; aria: string }[] = [
  { scale: 1, label: 'A', aria: 'Default text size' },
  { scale: 1.15, label: 'A+', aria: 'Large text size' },
  { scale: 1.3, label: 'A++', aria: 'Extra large text size' },
];

function LanguageSwitcher() {
  const { lang, setLang, t } = useApp();
  return (
    <div className="seg-group" role="group" aria-label={t.languageLabel}>
      {LANGS.map((l) => (
        <button
          key={l.code}
          type="button"
          lang={l.code}
          aria-pressed={lang === l.code}
          aria-label={l.label === l.name ? l.name : `${l.label} (${l.name})`}
          onClick={() => setLang(l.code)}
          className="seg-btn"
        >
          {l.label}
        </button>
      ))}
    </div>
  );
}

function FontControls() {
  const { fontScale, setFontScale, t } = useApp();
  return (
    <div className="seg-group" role="group" aria-label={t.textSizeLabel}>
      {SIZES.map((s) => (
        <button
          key={s.scale}
          type="button"
          aria-pressed={fontScale === s.scale}
          aria-label={`${s.label}: ${s.aria}`}
          onClick={() => setFontScale(s.scale)}
          className="seg-btn"
        >
          {s.label}
        </button>
      ))}
    </div>
  );
}

/** One button that steps through the text sizes; used on laptop widths where three won't fit. */
function FontCycleButton() {
  const { fontScale, setFontScale, t } = useApp();
  const i = Math.max(0, SIZES.findIndex((s) => s.scale === fontScale));
  const next = SIZES[(i + 1) % SIZES.length];
  return (
    <div className="seg-group">
      <button
        type="button"
        className="seg-btn"
        aria-label={`${t.textSizeLabel}: ${SIZES[i].label}`}
        title={t.textSizeLabel}
        onClick={() => setFontScale(next.scale)}
      >
        {SIZES[i].label}
      </button>
    </div>
  );
}

/**
 * Floating glass-pill header (spec §2). `variant` is kept for backwards compatibility
 * with older pages; the header looks the same everywhere.
 */
export function Navbar(_props: { variant?: 'light' | 'hero' }) {
  const { t } = useApp();
  const pathname = usePathname() || '/';
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => setOpen(false), [pathname]);

  // Escape closes the mobile menu and puts focus back on its button.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  // Shrink the header once the page is scrolled.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const links = [
    { href: '/', label: t.navHome },
    { href: '/find-food', label: t.navFindFood },
    { href: '/donate', label: t.navDonateFood },
    { href: '/donors', label: t.navDonors },
    { href: '/how-it-works', label: t.navHowItWorks },
  ];
  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href));

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[200] bg-provecho-primary text-white font-semibold px-4 py-3 rounded-full"
      >
        {t.skipToContent}
      </a>
      <header className="sticky top-4 z-[100] mx-[4%] xl:mx-4 2xl:mx-[4%] mt-4">
        <div className={`glass-pill ${scrolled ? 'is-scrolled' : ''}`}>
          <Link href="/" className="flex items-center gap-2.5 min-h-[3rem] pr-2 rounded-full shrink-0">
            <BrandMark />
            <span className="brand-name font-display text-[1.35rem] font-semibold tracking-tight text-provecho-text">
              Provecho
            </span>
          </Link>

          <nav className="hidden xl:flex items-center gap-1" aria-label="Primary Navigation">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={`nav-pill ${isActive(l.href) ? 'active' : ''}`}
                aria-current={isActive(l.href) ? 'page' : undefined}
              >
                {l.label}
              </Link>
            ))}
          </nav>

          <div className="hidden xl:flex items-center gap-2">
            <SiteSearch />
            <LanguageSwitcher />
            <div className="hidden 2xl:block">
              <FontControls />
            </div>
            <div className="2xl:hidden">
              <FontCycleButton />
            </div>
            <ThemeToggle />
            <NotificationBell />
            <AccountMenu compact />
          </div>

          <div className="flex xl:hidden items-center gap-2">
            <AccountMenu className="hidden sm:flex" />
            <SiteSearch />
            <NotificationBell />
            <button
              ref={menuButtonRef}
              type="button"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              aria-controls="mobile-menu"
              aria-label={open ? t.menuClose : t.menuOpen}
              className="touch-target rounded-full flex items-center justify-center bg-provecho-tint text-provecho-text"
            >
              {open ? <X className="w-6 h-6" aria-hidden="true" /> : <Menu className="w-6 h-6" aria-hidden="true" />}
            </button>
          </div>
        </div>

        {open && (
          <div
            id="mobile-menu"
            className="xl:hidden mt-2 rounded-[28px] bg-white/95 backdrop-blur-xl border border-provecho-border shadow-xl p-4 space-y-4 motion-safe:animate-[pv-rise_0.22s_ease-out]"
          >
            <nav className="grid gap-1" aria-label="Primary Navigation">
              {links.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  className={`nav-pill ${isActive(l.href) ? 'active' : ''}`}
                  aria-current={isActive(l.href) ? 'page' : undefined}
                >
                  {l.label}
                </Link>
              ))}
            </nav>
            <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-provecho-border">
              <LanguageSwitcher />
              <FontControls />
              <ThemeToggle />
            </div>
            <InstallAppButton />
            <AccountMenu block className="sm:hidden" />
          </div>
        )}
      </header>
      <Breadcrumbs />
    </>
  );
}
