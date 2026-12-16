'use client';

import React, { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { ArrowUp, Mail, MessageCircle, ShieldCheck, X } from 'lucide-react';
import { useApp } from './AppContext';
import { CopyButton } from './CopyButton';
import { prefersReducedMotion } from '@/lib/motion';
import { Consent, OPEN_PRIVACY_EVENT, getConsent, recordConsentOnServer, setConsent } from '@/lib/consent';
import { captureUtm, clearStoredUtm, persistPendingUtm } from '@/lib/utm';

export const SUPPORT_EMAIL = 'support@provecho.org';

/** Thin bar at the very top that fills as the page scrolls. Decorative, so hidden from screen readers. */
function ScrollProgress() {
  const barRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const el = document.documentElement;
      const max = el.scrollHeight - el.clientHeight;
      const p = max > 0 ? Math.min(1, el.scrollTop / max) : 0;
      if (barRef.current) barRef.current.style.transform = `scaleX(${p})`;
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);
  return (
    <div className="no-print fixed inset-x-0 top-0 z-[150] h-1 pointer-events-none" aria-hidden="true">
      <div ref={barRef} className="h-full origin-left bg-gradient-to-r from-provecho-secondary to-provecho-accent" style={{ transform: 'scaleX(0)' }} />
    </div>
  );
}

function useScrolledPast(px: number) {
  const [past, setPast] = useState(false);
  useEffect(() => {
    const onScroll = () => setPast(window.scrollY > px);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [px]);
  return past;
}

function BackToTop({ visible }: { visible: boolean }) {
  const { t } = useApp();
  const toTop = () => {
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    // Move keyboard focus to the top too, so the next Tab starts at the header.
    const main = document.getElementById('main-content');
    if (main) {
      if (!main.hasAttribute('tabindex')) main.setAttribute('tabindex', '-1');
      main.focus({ preventScroll: true });
    }
  };
  return (
    <button
      type="button"
      onClick={toTop}
      aria-label={t.backToTop}
      title={t.backToTop}
      tabIndex={visible ? 0 : -1}
      aria-hidden={!visible}
      className={`fab fab-quiet transition-[opacity,transform] duration-300 ${
        visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3 pointer-events-none'
      }`}
    >
      <ArrowUp className="w-5 h-5" aria-hidden="true" />
    </button>
  );
}

function FloatingContact() {
  const { t } = useApp();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDown);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className="relative">
      {open && (
        <div
          id="contact-panel"
          role="region"
          aria-labelledby="contact-title"
          className="absolute bottom-[calc(100%+0.75rem)] right-0 w-[min(20rem,calc(100vw-2rem))] card shadow-[0_24px_60px_rgba(0,0,0,0.18)] p-5 space-y-4 motion-safe:animate-[pv-rise_0.2s_ease-out]"
        >
          <div>
            <h2 id="contact-title" className="text-lg text-provecho-text">
              {t.contactTitle}
            </h2>
            <p className="text-sm text-provecho-muted mt-1">{t.contactBody}</p>
          </div>
          <div className="flex items-center gap-2">
            <a href={`mailto:${SUPPORT_EMAIL}`} className="btn-primary !py-2.5 !px-4 flex-1 text-sm">
              <Mail className="w-4 h-4" aria-hidden="true" />
              {t.contactEmail}
            </a>
            <CopyButton text={SUPPORT_EMAIL} label={`${t.copy}: ${SUPPORT_EMAIL}`} compact />
          </div>
          <p className="text-xs text-provecho-muted break-all">{SUPPORT_EMAIL}</p>
          <a
            href="/contact"
            onClick={() => setOpen(false)}
            className="flex items-center min-h-[3rem] text-sm font-semibold text-provecho-primary underline-offset-4 hover:underline"
          >
            {t.contactForm}
          </a>
          <a
            href="/#faq"
            onClick={() => setOpen(false)}
            className="inline-flex items-center min-h-[3rem] text-sm font-semibold text-provecho-primary underline-offset-4 hover:underline"
          >
            {t.contactFaq}
          </a>
        </div>
      )}
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="contact-panel"
        aria-label={open ? t.close : t.contactOpen}
        title={t.contactOpen}
        className="fab fab-brand"
      >
        {open ? <X className="w-6 h-6" aria-hidden="true" /> : <MessageCircle className="w-6 h-6" aria-hidden="true" />}
      </button>
    </div>
  );
}

/**
 * Compact privacy bar along the bottom edge. While it is open the page gets matching bottom
 * padding, so it never sits on top of buttons at the end of a page. The X keeps "Essential only".
 */
function CookieBanner({ onChoice }: { onChoice: (c: Consent) => void }) {
  const { t } = useApp();
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const body = document.body;
    const previous = body.style.paddingBottom;
    const sync = () => {
      body.style.paddingBottom = `${el.offsetHeight}px`;
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => {
      ro.disconnect();
      body.style.paddingBottom = previous;
    };
  }, []);

  return (
    <section
      ref={ref}
      role="region"
      aria-labelledby="privacy-title"
      className="no-print fixed z-[160] inset-x-0 bottom-0 border-t border-provecho-primary/15 bg-[var(--surface-card)] shadow-[0_-8px_30px_rgba(0,0,0,0.10)] motion-safe:animate-[pv-rise_0.3s_ease-out]"
    >
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-3 pr-14 flex flex-col lg:flex-row lg:items-center gap-2 lg:gap-6 lg:max-w-none">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-3">
            <h2 id="privacy-title" className="flex items-center gap-2 text-base text-provecho-text">
              <ShieldCheck className="w-4 h-4 text-provecho-primary shrink-0" aria-hidden="true" />
              {t.cookieTitle}
            </h2>
            <a href="/cookies" className="text-xs font-semibold text-provecho-primary underline underline-offset-4 lg:hidden">
              {t.cookieMore}
            </a>
          </div>
          <p className="text-xs sm:text-sm text-provecho-muted leading-snug line-clamp-2 lg:line-clamp-none">{t.cookieBody}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button type="button" className="btn-primary !min-h-[2.5rem] !py-2 !px-4 text-sm" onClick={() => onChoice('all')}>
            {t.cookieAllow}
          </button>
          <button type="button" className="btn-secondary !min-h-[2.5rem] !py-1.5 !px-4 text-sm" onClick={() => onChoice('essential')}>
            {t.cookieEssential}
          </button>
          <a href="/cookies" className="hidden lg:inline-flex items-center min-h-[2.5rem] px-1 text-sm font-semibold text-provecho-primary underline underline-offset-4">
            {t.cookieMore}
          </a>
        </div>
        <button
          type="button"
          onClick={() => onChoice('essential')}
          aria-label={`${t.close}: ${t.cookieEssential}`}
          title={t.close}
          className="absolute top-2 right-2 inline-flex items-center justify-center w-10 h-10 rounded-full text-provecho-muted hover:bg-provecho-light hover:text-provecho-text"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}

/**
 * Site-wide extras rendered once from the root layout: scroll progress bar,
 * privacy banner (+ first-party UTM capture), back-to-top and contact buttons,
 * and opening every FAQ answer when the page is printed.
 */
// Pages where a phone screen is mostly a form with its main button near the bottom.
// The floating buttons would sit on top of that button, so phones don't show them there.
const FORM_PAGES = ['/login', '/auth', '/donate', '/contact'];

/** True while a text field has focus, i.e. the on-screen keyboard is likely up. */
function useTyping() {
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const check = () => {
      const el = document.activeElement as HTMLElement | null;
      setTyping(Boolean(el && (el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || (el.tagName === 'INPUT' && !['checkbox', 'radio', 'button', 'submit'].includes((el as HTMLInputElement).type)))));
    };
    const later = () => setTimeout(check, 0);
    document.addEventListener('focusin', check);
    document.addEventListener('focusout', later);
    return () => {
      document.removeEventListener('focusin', check);
      document.removeEventListener('focusout', later);
    };
  }, []);
  return typing;
}

export function SiteChrome() {
  const [bannerOpen, setBannerOpen] = useState(false);
  const scrolled = useScrolledPast(600);
  const pathname = usePathname() ?? '/';
  const typing = useTyping();
  const formPage = FORM_PAGES.some((p) => pathname === p || pathname.startsWith(p + '/'));

  useEffect(() => {
    const consent = getConsent();
    setBannerOpen(consent === null);
    captureUtm(consent);
    const reopen = () => setBannerOpen(true);
    window.addEventListener(OPEN_PRIVACY_EVENT, reopen);
    return () => window.removeEventListener(OPEN_PRIVACY_EVENT, reopen);
  }, []);

  // Print every FAQ answer, then restore what was open.
  useEffect(() => {
    let reopened: HTMLDetailsElement[] = [];
    const before = () => {
      reopened = Array.from(document.querySelectorAll<HTMLDetailsElement>('details:not([open])'));
      reopened.forEach((d) => (d.open = true));
    };
    const after = () => {
      reopened.forEach((d) => (d.open = false));
      reopened = [];
    };
    window.addEventListener('beforeprint', before);
    window.addEventListener('afterprint', after);
    return () => {
      window.removeEventListener('beforeprint', before);
      window.removeEventListener('afterprint', after);
    };
  }, []);

  const choose = (c: Consent) => {
    setConsent(c);
    void recordConsentOnServer(c);
    if (c === 'all') persistPendingUtm();
    else clearStoredUtm();
    setBannerOpen(false);
  };

  return (
    <>
      <ScrollProgress />
      {bannerOpen && <CookieBanner onChoice={choose} />}
      <div
        className={`no-print fixed z-[140] right-4 bottom-4 sm:right-6 sm:bottom-6 flex-col items-end gap-3 ${
          bannerOpen ? 'hidden' : typing || formPage ? 'hidden sm:flex' : 'flex'
        }`}
      >
        <BackToTop visible={scrolled} />
        <FloatingContact />
      </div>
    </>
  );
}
