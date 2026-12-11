'use client';

import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useApp } from './AppContext';

export function ThemeToggle({ className = '' }: { className?: string }) {
  const { theme, toggleTheme, t } = useApp();
  const dark = theme === 'dark';
  const label = dark ? t.themeToLight : t.themeToDark;
  return (
    <button type="button" onClick={toggleTheme} aria-label={label} title={label} className={`icon-btn ${className}`}>
      {dark ? <Sun className="w-5 h-5" aria-hidden="true" /> : <Moon className="w-5 h-5" aria-hidden="true" />}
    </button>
  );
}
