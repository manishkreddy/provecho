'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Sprout,
  HeartHandshake,
  Search,
  Bell,
  Menu,
  X,
  Globe,
  Type,
  LogIn,
} from 'lucide-react';
import { useApp } from './AppContext';
import { LanguageCode } from '@/services/i18n';

export function Navbar({ variant = 'light' }: { variant?: 'light' | 'hero' }) {
  const { lang, setLang, t, fontScale, setFontScale } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isHero = variant === 'hero';
  const textColor = isHero ? 'text-white' : 'text-provecho-text';
  const navBg = isHero
    ? 'bg-transparent'
    : 'bg-white/95 backdrop-blur border-b border-emerald-100 sticky top-0 z-40';

  const cycleFontScale = () => {
    if (fontScale === 'normal') setFontScale('lg');
    else if (fontScale === 'lg') setFontScale('xl');
    else setFontScale('normal');
  };

  return (
    <header className={navBg}>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 bg-provecho-accent text-provecho-text font-semibold px-4 py-2 rounded-lg"
      >
        Skip to main content
      </a>

      <nav
        aria-label="Primary Navigation"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4"
      >
        {/* Brand */}
        <Link
          href="/"
          className={`flex items-center gap-2.5 font-bold text-xl tracking-tight touch-target px-1 rounded-lg ${textColor}`}
        >
          <span className="w-10 h-10 rounded-xl bg-provecho-lime text-provecho-primaryDark flex items-center justify-center shadow-sm">
            <Sprout className="w-6 h-6" aria-hidden="true" />
          </span>
          <span>PROVECHO</span>
        </Link>

        {/* Desktop Links */}
        <div className={`hidden md:flex items-center gap-6 font-medium text-sm ${textColor}`}>
          <Link href="/#how-it-works" className="hover:opacity-80 py-2 px-2 rounded-lg">
            {t.navHowItWorks}
          </Link>
          <Link
            href="/dashboard/receiver"
            className="flex items-center gap-1.5 hover:opacity-80 py-2 px-2 rounded-lg"
          >
            <Search className="w-4 h-4" aria-hidden="true" />
            <span>{t.navFindFood}</span>
          </Link>
          <Link
            href="/donate"
            className="flex items-center gap-1.5 hover:opacity-80 py-2 px-2 rounded-lg"
          >
            <HeartHandshake className="w-4 h-4" aria-hidden="true" />
            <span>{t.navDonateFood}</span>
          </Link>
          <Link
            href="/notifications"
            className="flex items-center gap-1.5 hover:opacity-80 py-2 px-2 rounded-lg"
            aria-label="Notifications"
          >
            <Bell className="w-4 h-4" aria-hidden="true" />
            <span>Alerts</span>
          </Link>
        </div>

        {/* Accessibility & Auth Controls */}
        <div className="hidden md:flex items-center gap-3">
          {/* Font Size Toggle */}
          <button
            type="button"
            onClick={cycleFontScale}
            aria-label={`Change text size (current: ${fontScale})`}
            title="Adjust text size"
            className={`touch-target px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition ${
              isHero
                ? 'border-white/30 text-white hover:bg-white/10'
                : 'border-emerald-200 text-provecho-text hover:bg-provecho-light'
            }`}
          >
            <Type className="w-4 h-4" aria-hidden="true" />
            <span>{fontScale === 'normal' ? 'A' : fontScale === 'lg' ? 'A+' : 'A++'}</span>
          </button>

          {/* Language Selector */}
          <label className="sr-only" htmlFor="lang-select">
            Select language
          </label>
          <div className="relative flex items-center">
            <Globe
              className={`w-4 h-4 absolute left-3 pointer-events-none ${
                isHero ? 'text-white' : 'text-provecho-primary'
              }`}
              aria-hidden="true"
            />
            <select
              id="lang-select"
              value={lang}
              onChange={(e) => setLang(e.target.value as LanguageCode)}
              className={`touch-target pl-9 pr-3 py-2 rounded-xl border text-sm font-medium appearance-none cursor-pointer ${
                isHero
                  ? 'bg-white/10 border-white/30 text-white [&>option]:text-provecho-text'
                  : 'bg-white border-emerald-200 text-provecho-text'
              }`}
            >
              <option value="en">English</option>
              <option value="kn">ಕನ್ನಡ</option>
              <option value="hi">हिन्दी</option>
            </select>
          </div>

          <Link
            href="/auth/login"
            className={`touch-target px-5 py-2.5 rounded-full font-semibold text-sm flex items-center gap-2 shadow-sm transition ${
              isHero
                ? 'bg-provecho-lime text-provecho-primaryDark hover:brightness-95'
                : 'bg-provecho-primary text-white hover:bg-provecho-primaryDark'
            }`}
          >
            <LogIn className="w-4 h-4" aria-hidden="true" />
            <span>{t.navSignIn}</span>
          </Link>
        </div>

        {/* Mobile Menu Button */}
        <button
          type="button"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className={`md:hidden touch-target p-2.5 rounded-xl border ${
            isHero ? 'border-white/30 text-white' : 'border-emerald-200 text-provecho-text'
          }`}
        >
          {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </nav>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden bg-white text-provecho-text border-t border-emerald-100 px-4 py-4 space-y-3 shadow-lg">
          <Link
            href="/dashboard/receiver"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-3 p-3 rounded-xl hover:bg-provecho-light font-medium touch-target"
          >
            <Search className="w-5 h-5 text-provecho-primary" aria-hidden="true" />
            <span>{t.navFindFood}</span>
          </Link>
          <Link
            href="/donate"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-3 p-3 rounded-xl hover:bg-provecho-light font-medium touch-target"
          >
            <HeartHandshake className="w-5 h-5 text-provecho-primary" aria-hidden="true" />
            <span>{t.navDonateFood}</span>
          </Link>
          <Link
            href="/notifications"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-3 p-3 rounded-xl hover:bg-provecho-light font-medium touch-target"
          >
            <Bell className="w-5 h-5 text-provecho-primary" aria-hidden="true" />
            <span>Notifications</span>
          </Link>
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-emerald-100">
            <select
              aria-label="Language"
              value={lang}
              onChange={(e) => setLang(e.target.value as LanguageCode)}
              className="touch-target px-3 py-2 rounded-xl border border-emerald-200 text-sm font-medium bg-white"
            >
              <option value="en">English</option>
              <option value="kn">ಕನ್ನಡ</option>
              <option value="hi">हिन्दी</option>
            </select>
            <button
              type="button"
              onClick={cycleFontScale}
              className="touch-target px-3 py-2 rounded-xl border border-emerald-200 text-sm font-semibold"
            >
              Text: {fontScale.toUpperCase()}
            </button>
            <Link
              href="/auth/login"
              onClick={() => setMobileOpen(false)}
              className="touch-target px-5 py-2.5 rounded-full bg-provecho-primary text-white font-semibold text-sm"
            >
              {t.navSignIn}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
