'use client';

import React from 'react';
import { useApp } from './AppContext';

const LOCALES = { en: 'en-IN', kn: 'kn-IN', hi: 'hi-IN' } as const;

/** Set at build time in next.config.mjs, so it changes on every deploy. */
const BUILD_DATE = process.env.NEXT_PUBLIC_BUILD_DATE;

/** "Site last updated: 11 Dec 2026". Fixed to India time so server and browser render the same text. */
export function LastUpdated({ className = '' }: { className?: string }) {
  const { t, lang } = useApp();
  if (!BUILD_DATE) return null;
  const date = new Date(BUILD_DATE);
  if (Number.isNaN(date.getTime())) return null;
  const label = new Intl.DateTimeFormat(LOCALES[lang], { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(date);
  return (
    <span className={className}>
      {t.lastUpdated}: <time dateTime={BUILD_DATE}>{label}</time>
    </span>
  );
}
