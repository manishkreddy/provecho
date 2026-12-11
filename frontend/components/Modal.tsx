'use client';

import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useApp } from './AppContext';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  /** id of the element that names the dialog */
  labelledBy: string;
  describedBy?: string;
  children: React.ReactNode;
  /** Where the panel sits: centred (confirmations) or near the top (search). */
  position?: 'center' | 'top';
  className?: string;
  /** Element to focus when the dialog opens; defaults to the first focusable control. */
  initialFocus?: React.RefObject<HTMLElement | null>;
  showClose?: boolean;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Accessible modal dialog: traps Tab focus, closes on Escape or backdrop click,
 * locks page scroll and returns focus to whatever opened it.
 */
export function Modal({
  open,
  onClose,
  labelledBy,
  describedBy,
  children,
  position = 'center',
  className = '',
  initialFocus,
  showClose = true,
}: ModalProps) {
  const { t } = useApp();
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    const first = initialFocus?.current || panel?.querySelector<HTMLElement>(FOCUSABLE);
    first?.focus();

    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab' || !panel) return;
      const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null);
      if (!items.length) return;
      const firstEl = items[0];
      const lastEl = items[items.length - 1];
      if (e.shiftKey && document.activeElement === firstEl) {
        e.preventDefault();
        lastEl.focus();
      } else if (!e.shiftKey && document.activeElement === lastEl) {
        e.preventDefault();
        firstEl.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      previouslyFocused?.focus?.();
    };
  }, [open, initialFocus]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className={`no-print fixed inset-0 z-[300] flex justify-center px-4 bg-[rgba(10,16,12,0.55)] backdrop-blur-sm motion-safe:animate-[pv-fade_0.18s_ease-out] ${
        position === 'top' ? 'items-start pt-[10vh]' : 'items-center'
      }`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        className={`relative w-full card shadow-[0_30px_80px_rgba(0,0,0,0.25)] motion-safe:animate-[pv-rise_0.22s_cubic-bezier(0.2,0.8,0.2,1)] ${className}`}
      >
        {showClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="absolute right-3 top-3 touch-target rounded-full flex items-center justify-center text-provecho-muted hover:bg-provecho-tint hover:text-provecho-text transition-colors"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        )}
        {children}
      </div>
    </div>,
    document.body,
  );
}
