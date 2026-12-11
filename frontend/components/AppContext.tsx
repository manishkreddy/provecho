'use client';

import React, { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';

// useLayoutEffect warns during server rendering; it only matters in the browser.
const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;
import { LanguageCode, TRANSLATIONS, TranslationDict } from '@/services/i18n';

export type FontScale = 1 | 1.15 | 1.3;
export type HeroRole = 'donor' | 'receiver';
export type Theme = 'light' | 'dark';

/** localStorage key for the theme; also read by the inline script in app/layout.tsx. */
export const THEME_KEY = 'provecho:theme';

interface AppContextValue {
  lang: LanguageCode;
  setLang: (lang: LanguageCode) => void;
  t: TranslationDict;
  fontScale: FontScale;
  setFontScale: (scale: FontScale) => void;
  role: HeroRole;
  setRole: (role: HeroRole) => void;
  theme: Theme;
  toggleTheme: () => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

const STORAGE_KEY = 'provecho:prefs';

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLang] = useState<LanguageCode>('en');
  const [fontScale, setFontScale] = useState<FontScale>(1);
  const [role, setRole] = useState<HeroRole>('donor');
  const [hydrated, setHydrated] = useState(false);
  // The inline script in layout.tsx puts `dark` on <html> before paint; this state keeps it in sync after.
  const [theme, setTheme] = useState<Theme>('light');
  const [themeChosen, setThemeChosen] = useState(false);

  const themeReady = useRef(false);

  // Keep <html class="dark"> in sync with the state. Declared before the effect below so that on the
  // first commit it runs while themeReady is still false and doesn't undo the inline script.
  useIsoLayoutEffect(() => {
    if (themeReady.current) document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  // Hydration resets <html>'s class, dropping the `dark` the inline script added. Re-apply it in a
  // layout effect (before the browser paints) so dark-mode visitors never see a light flash.
  useIsoLayoutEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(THEME_KEY);
    } catch {
      /* ignore */
    }
    const systemDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
    const initial: Theme = saved ? (saved === 'dark' ? 'dark' : 'light') : systemDark ? 'dark' : 'light';
    document.documentElement.classList.toggle('dark', initial === 'dark');
    themeReady.current = true;
    setTheme(initial);
    setThemeChosen(Boolean(saved));
  }, []);

  // Until the visitor picks a theme, follow the system setting live.
  useEffect(() => {
    if (themeChosen || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setTheme(mq.matches ? 'dark' : 'light');
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, [themeChosen]);

  const toggleTheme = () => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    setThemeChosen(true);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      /* ignore */
    }
  };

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
      value={{ lang, setLang, t: TRANSLATIONS[lang], fontScale, setFontScale, role, setRole, theme, toggleTheme }}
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
