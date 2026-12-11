'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, Mail, MessageCircle, ShieldCheck, X } from 'lucide-react';
import { useApp } from './AppContext';
import { CopyButton } from './CopyButton';
import { prefersReducedMotion } from '@/lib/motion';
import { Consent, OPEN_PRIVACY_EVENT, getConsent, setConsent } from '@/lib/consent';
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

function CookieBanner({ onChoice }: { onChoice: (c: Consent) => void }) {
  const { t } = useApp();
  return (
    <section
      role="region"
      aria-labelledby="privacy-title"
      className="no-print fixed z-[160] bottom-3 left-3 right-3 sm:right-auto sm:max-w-[26rem] card shadow-[0_24px_60px_rgba(0,0,0,0.18)] p-5 space-y-3 motion-safe:animate-[pv-rise_0.3s_ease-out]"
    >
      <h2 id="privacy-title" className="flex items-center gap-2 text-lg text-provecho-text">
        <ShieldCheck className="w-5 h-5 text-provecho-primary" aria-hidden="true" />
        {t.cookieTitle}
      </h2>
      <p className="text-sm text-provecho-muted leading-relaxed">{t.cookieBody}</p>
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button type="button" className="btn-primary !py-2.5 !px-4 text-sm" onClick={() => onChoice('all')}>
          {t.cookieAllow}
        </button>
        <button type="button" className="btn-secondary !py-2 !px-4 text-sm" onClick={() => onChoice('essential')}>
          {t.cookieEssential}
        </button>
        {/* Plain <a> so a same-page hash change fires `hashchange` and FaqSection opens the answer. */}
        <a href="/#faq-privacy" className="inline-flex items-center min-h-[3rem] px-1 text-sm font-semibold text-provecho-primary underline underline-offset-4">
          {t.cookieMore}
        </a>
      </div>
    </section>
  );
}

/**
 * Site-wide extras rendered once from the root layout: scroll progress bar,
 * privacy banner (+ first-party UTM capture), back-to-top and contact buttons,
 * and opening every FAQ answer when the page is printed.
 */
export function SiteChrome() {
  const [bannerOpen, setBannerOpen] = useState(false);
  const scrolled = useScrolledPast(600);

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
          bannerOpen ? 'hidden sm:flex' : 'flex'
        }`}
      >
        <BackToTop visible={scrolled} />
        <FloatingContact />
      </div>
    </>
  );
}
