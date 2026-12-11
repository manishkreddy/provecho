'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { LanguageCode, TRANSLATIONS, TranslationDict } from '@/services/i18n';

type FontScale = 'normal' | 'lg' | 'xl';

interface AppContextValue {
  lang: LanguageCode;
  setLang: (lang: LanguageCode) => void;
  t: TranslationDict;
  fontScale: FontScale;
  setFontScale: (scale: FontScale) => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLang] = useState<LanguageCode>('en');
  const [fontScale, setFontScale] = useState<FontScale>('normal');

  useEffect(() => {
    const html = document.documentElement;
    html.classList.remove('text-scale-lg', 'text-scale-xl');
    if (fontScale === 'lg') html.classList.add('text-scale-lg');
    if (fontScale === 'xl') html.classList.add('text-scale-xl');
  }, [fontScale]);

  return (
    <AppContext.Provider
      value={{
        lang,
        setLang,
        t: TRANSLATIONS[lang],
        fontScale,
        setFontScale,
      }}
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
