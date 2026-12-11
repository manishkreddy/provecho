'use client';

import React, { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { NgoCard } from './NgoCard';
import { DEMO_NGOS } from '@/lib/demoNgos';
import { prefersReducedMotion } from '@/lib/motion';

/** Horizontally scrolling row of receiver cards with previous/next buttons. */
export function NgoCarousel() {
  const listRef = useRef<HTMLUListElement>(null);
  const scroll = (dir: 1 | -1) => {
    const el = listRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.min(el.clientWidth * 0.85, 640), behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  };

  return (
    <section className="w-full max-w-[1400px] mx-auto px-[4%] py-12" aria-labelledby="ngo-title">
      <div data-reveal className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h2 id="ngo-title" className="text-[clamp(1.75rem,3vw,2.5rem)] text-provecho-text">
            Who receives the food
          </h2>
          <p className="mt-2 text-provecho-muted max-w-[60ch]">
            Shelters, kitchens and homes are checked by our team before they can request food. These examples are
            fictional and marked Demo Data.
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => scroll(-1)} className="touch-target rounded-full border-2 border-provecho-border bg-white flex items-center justify-center hover:border-provecho-primary" aria-label="Previous receivers">
            <ChevronLeft className="w-5 h-5" aria-hidden="true" />
          </button>
          <button type="button" onClick={() => scroll(1)} className="touch-target rounded-full border-2 border-provecho-border bg-white flex items-center justify-center hover:border-provecho-primary" aria-label="Next receivers">
            <ChevronRight className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      </div>
      <ul
        ref={listRef}
        tabIndex={0}
        aria-label="Verified receivers (demo)"
        className="flex gap-5 overflow-x-auto snap-x snap-mandatory pb-4 -mx-1 px-1 [scrollbar-width:thin]"
      >
        {DEMO_NGOS.map((ngo) => (
          <li key={ngo.id} data-reveal className="snap-start shrink-0 w-[85%] sm:w-[320px]">
            <NgoCard ngo={ngo} />
          </li>
        ))}
      </ul>
    </section>
  );
}
