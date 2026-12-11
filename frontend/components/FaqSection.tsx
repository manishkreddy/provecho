'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ChevronsDownUp, ChevronsUpDown, HelpCircle } from 'lucide-react';
import { useApp } from './AppContext';
import { LastUpdated } from './LastUpdated';

/** Expandable FAQ. Each answer has an anchor (#faq-<id>) that opens it, used by site search and the privacy banner. */
export function FaqSection() {
  const { t } = useApp();
  const listRef = useRef<HTMLDivElement>(null);
  const [allOpen, setAllOpen] = useState(false);

  const details = () => Array.from(listRef.current?.querySelectorAll('details') ?? []);

  useEffect(() => {
    const timers: number[] = [];
    let userMoved = false;
    const stop = () => {
      userMoved = true;
    };

    const openFromHash = () => {
      const hash = decodeURIComponent(window.location.hash.slice(1));
      if (!hash.startsWith('faq-')) return false;
      const el = document.getElementById(hash);
      if (!(el instanceof HTMLDetailsElement)) return false;
      el.open = true;
      setAllOpen(details().every((d) => d.open));
      // 'instant' beats the page's smooth scrolling, which the browser's own hash jump can interrupt.
      el.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior });
      el.querySelector('summary')?.focus({ preventScroll: true });
      return true;
    };

    // On first load, sections above the FAQ (listings, map) can still grow after we scroll,
    // so line the answer up again a couple of times unless the visitor has started scrolling.
    if (openFromHash()) {
      window.addEventListener('wheel', stop, { passive: true, once: true });
      window.addEventListener('touchstart', stop, { passive: true, once: true });
      window.addEventListener('keydown', stop, { once: true });
      for (const ms of [400, 1200, 2500]) timers.push(window.setTimeout(() => !userMoved && openFromHash(), ms));
    }
    const onHash = () => {
      openFromHash();
    };
    window.addEventListener('hashchange', onHash);
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('wheel', stop);
      window.removeEventListener('touchstart', stop);
      window.removeEventListener('keydown', stop);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleAll = () => {
    const next = !allOpen;
    details().forEach((d) => (d.open = next));
    setAllOpen(next);
  };

  const onToggle = () => setAllOpen(details().every((d) => d.open));

  return (
    <section id="faq" className="max-w-3xl mx-auto px-[4%] py-12 scroll-mt-28" aria-labelledby="faq-title">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <h2 data-reveal id="faq-title" className="flex items-center gap-3 text-[clamp(1.6rem,2.6vw,2.2rem)] text-provecho-text">
          <HelpCircle className="w-7 h-7 text-provecho-primary" aria-hidden="true" />
          {t.faqTitle}
        </h2>
        <button type="button" onClick={toggleAll} aria-controls="faq-list" className="no-print chip !min-h-[2.75rem] text-sm">
          {allOpen ? <ChevronsDownUp className="w-4 h-4" aria-hidden="true" /> : <ChevronsUpDown className="w-4 h-4" aria-hidden="true" />}
          {allOpen ? t.faqCloseAll : t.faqOpenAll}
        </button>
      </div>
      <div id="faq-list" ref={listRef} className="space-y-3">
        {t.faq.map((faq) => (
          <details key={faq.id} id={`faq-${faq.id}`} data-reveal className="faq-item card px-6 py-4 group scroll-mt-28" onToggle={onToggle}>
            <summary className="min-h-[3rem] font-bold text-provecho-text cursor-pointer list-none flex items-center justify-between gap-4 rounded-xl">
              <span>{faq.q}</span>
              <span
                className="shrink-0 w-8 h-8 rounded-full bg-provecho-light text-provecho-primary font-bold text-xl flex items-center justify-center transition-transform duration-300 group-open:rotate-45"
                aria-hidden="true"
              >
                +
              </span>
            </summary>
            <p className="faq-answer pb-2 pt-1 text-provecho-muted leading-relaxed">{faq.a}</p>
          </details>
        ))}
      </div>
      <p className="mt-5 text-xs text-provecho-muted">
        <LastUpdated />
      </p>
    </section>
  );
}
