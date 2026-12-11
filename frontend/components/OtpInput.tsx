'use client';

import React, { useRef } from 'react';

interface OtpInputProps {
  value: string;
  onChange: (value: string) => void;
  length?: number;
  disabled?: boolean;
  labelledBy?: string;
  invalid?: boolean;
  autoFocus?: boolean;
}

/**
 * Accessible 6-box verification code input. `value` may contain spaces for empty boxes;
 * strip whitespace before submitting. Supports typing, paste, backspace and
 * arrow keys, and the OS one-time-code autofill on the first box.
 */
export function OtpInput({ value, onChange, length = 6, disabled, labelledBy, invalid, autoFocus }: OtpInputProps) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  // Empty positions are stored as spaces so a gap in the middle keeps its place.
  const digits = Array.from({ length }, (_, i) => (value[i] && value[i] !== ' ' ? value[i] : ''));
  const emit = (next: string[]) => onChange(next.map((c) => c || ' ').join('').trimEnd());

  const setAt = (index: number, chars: string) => {
    const clean = chars.replace(/\D/g, '');
    if (!clean) return;
    const next = digits.slice();
    let i = index;
    for (const c of clean) {
      if (i >= length) break;
      next[i++] = c;
    }
    emit(next);
    refs.current[Math.min(i, length - 1)]?.focus();
  };

  return (
    <div className="flex justify-between gap-2 sm:gap-3" role="group" aria-labelledby={labelledBy}>
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={length}
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          autoFocus={autoFocus && i === 0}
          aria-label={`Digit ${i + 1} of ${length}`}
          aria-invalid={invalid || undefined}
          disabled={disabled}
          value={d}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => {
            const v = e.target.value;
            if (v === '') {
              const next = digits.slice();
              next[i] = '';
              emit(next);
              return;
            }
            setAt(i, v.length > 1 && d ? v.replace(d, '') || v : v);
          }}
          onPaste={(e) => {
            e.preventDefault();
            setAt(i, e.clipboardData.getData('text'));
          }}
          onKeyDown={(e) => {
            if (e.key === 'Backspace' && !digits[i] && i > 0) {
              e.preventDefault();
              const next = digits.slice();
              next[i - 1] = '';
              emit(next);
              refs.current[i - 1]?.focus();
            } else if (e.key === 'ArrowLeft' && i > 0) {
              e.preventDefault();
              refs.current[i - 1]?.focus();
            } else if (e.key === 'ArrowRight' && i < length - 1) {
              e.preventDefault();
              refs.current[i + 1]?.focus();
            }
          }}
          className={`w-full max-w-[3.5rem] h-14 sm:h-16 text-center text-2xl font-bold rounded-2xl border-2 bg-white text-provecho-text transition-colors ${
            invalid ? 'border-red-600' : d ? 'border-provecho-primary' : 'border-provecho-borderStrong'
          } focus:border-provecho-primary`}
        />
      ))}
    </div>
  );
}
