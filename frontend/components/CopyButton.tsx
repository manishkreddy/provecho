'use client';

import React, { useEffect, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { useApp } from './AppContext';

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through to the legacy path */
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

interface CopyButtonProps {
  /** Text to copy. Pass a function to compute it at click time (e.g. the current URL). */
  text: string | (() => string);
  label?: string;
  className?: string;
  /** Icon only, with the label as its accessible name. */
  compact?: boolean;
}

export function CopyButton({ text, label, className = '', compact = false }: CopyButtonProps) {
  const { t } = useApp();
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');

  useEffect(() => {
    if (state === 'idle') return;
    const id = window.setTimeout(() => setState('idle'), 2200);
    return () => window.clearTimeout(id);
  }, [state]);

  const onClick = async () => {
    const ok = await copyText(typeof text === 'function' ? text() : text);
    setState(ok ? 'copied' : 'failed');
  };

  const name = label || t.copy;
  const shown = state === 'copied' ? t.copied : name;

  return (
    <>
      <button
        type="button"
        onClick={onClick}
        aria-label={compact ? name : undefined}
        title={compact ? name : undefined}
        className={`copy-btn ${state === 'copied' ? 'is-copied' : ''} ${className}`}
      >
        {state === 'copied' ? <Check className="w-4 h-4" aria-hidden="true" /> : <Copy className="w-4 h-4" aria-hidden="true" />}
        {!compact && <span>{shown}</span>}
      </button>
      <span className="sr-only" role="status" aria-live="polite">
        {state === 'copied' ? t.copied : state === 'failed' ? t.copyFailed : ''}
      </span>
    </>
  );
}
