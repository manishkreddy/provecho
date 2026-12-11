'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { LanguageCode, TRANSLATIONS, TranslationDict } from '@/services/i18n';

export type FontScale = 1 | 1.15 | 1.3;
export type HeroRole = 'donor' | 'receiver';

interface AppContextValue {
  lang: LanguageCode;
  setLang: (lang: LanguageCode) => void;
  t: TranslationDict;
  fontScale: FontScale;
  setFontScale: (scale: FontScale) => void;
  role: HeroRole;
  setRole: (role: HeroRole) => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

const STORAGE_KEY = 'provecho:prefs';

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLang] = useState<LanguageCode>('en');
  const [fontScale, setFontScale] = useState<FontScale>(1);
  const [role, setRole] = useState<HeroRole>('donor');
  const [hydrated, setHydrated] = useState(false);

  // Restore saved language and text size.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      if (saved.lang && saved.lang in TRANSLATIONS) setLang(saved.lang);
      if ([1, 1.15, 1.3].includes(saved.fontScale)) setFontScale(saved.fontScale);
    } catch {
      /* ignore */
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ lang, fontScale }));
    } catch {
      /* ignore */
    }
  }, [lang, fontScale, hydrated]);

  useEffect(() => {
    document.documentElement.style.setProperty('--font-scale', String(fontScale));
  }, [fontScale]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    document.body.classList.toggle('receiver-theme', role === 'receiver');
  }, [role]);

  return (
    <AppContext.Provider
      value={{ lang, setLang, t: TRANSLATIONS[lang], fontScale, setFontScale, role, setRole }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
