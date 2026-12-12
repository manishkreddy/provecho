'use client';

import React from 'react';
import { Star } from 'lucide-react';
import { useApp } from './AppContext';
import { tr, trf } from '@/services/i18n-labels';

/** Read-only stars for a 0-5 score, with the number as text for screen readers. */
export function Stars({ value, size = 'w-4 h-4', className = '' }: { value: number; size?: string; className?: string }) {
  const { lang } = useApp();
  const v = Math.max(0, Math.min(5, value));
  return (
    <span className={`inline-flex items-center gap-0.5 ${className}`} role="img" aria-label={trf(lang, '{v} out of 5', { v: v.toFixed(1) })}>
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = Math.max(0, Math.min(1, v - (i - 1)));
        return (
          <span key={i} className={`relative inline-block ${size}`} aria-hidden="true">
            <Star className={`absolute inset-0 ${size} text-amber-300`} />
            <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
              <Star className={`${size} text-amber-500 fill-amber-400`} />
            </span>
          </span>
        );
      })}
    </span>
  );
}

/** 1-5 star picker built on radio buttons, so it works with keyboard and screen readers. */
export function StarInput({
  name,
  label,
  hint,
  value,
  onChange,
}: {
  name: string;
  label: string;
  hint?: string;
  value: number;
  onChange: (v: number) => void;
}) {
  const { lang } = useApp();
  const words = ['', 'Poor', 'Below average', 'OK', 'Good', 'Excellent'].map((w) => tr(lang, w));
  return (
    <fieldset className="grid grid-cols-1 sm:grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1">
      <legend className="sr-only">{label}</legend>
      <div aria-hidden="true">
        <p className="font-semibold text-sm">{label}</p>
        {hint && <p className="text-xs text-provecho-muted">{hint}</p>}
      </div>
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((i) => (
          <label key={i} className="cursor-pointer touch-target flex items-center justify-center">
            <input
              type="radio"
              name={name}
              value={i}
              checked={value === i}
              onChange={() => onChange(i)}
              className="sr-only peer"
              aria-label={trf(lang, '{label}: {i} of 5, {word}', { label, i, word: words[i] })}
            />
            <Star
              aria-hidden="true"
              className={`w-7 h-7 rounded peer-focus-visible:ring-2 peer-focus-visible:ring-provecho-primary ${
                i <= value ? 'text-amber-500 fill-amber-400' : 'text-provecho-border'
              }`}
            />
          </label>
        ))}
        <span className="w-20 text-xs text-provecho-muted text-right" aria-hidden="true">
          {value ? words[value] : tr(lang, 'Not rated')}
        </span>
      </div>
    </fieldset>
  );
}
