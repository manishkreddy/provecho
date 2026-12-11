'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { prefersReducedMotion } from '@/lib/motion';

/**
 * Fades and lifts any element marked `data-reveal` as it scrolls into view, in small
 * staggered batches. Watches the DOM so content that loads later is picked up too.
 * Does nothing under prefers-reduced-motion.
 */
export function ScrollReveal() {
  const pathname = usePathname();

  useEffect(() => {
    if (prefersReducedMotion()) return;
    gsap.registerPlugin(ScrollTrigger);
    const triggers: ScrollTrigger[] = [];
    let timer: number | undefined;

    const process = () => {
      const els = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]:not([data-reveal-ready])'));
      if (els.length === 0) return;
      els.forEach((el) => el.setAttribute('data-reveal-ready', ''));
      gsap.set(els, { autoAlpha: 0, y: 28 });
      triggers.push(
        ...ScrollTrigger.batch(els, {
          start: 'top 92%',
          once: true,
          onEnter: (batch) =>
            gsap.to(batch, {
              autoAlpha: 1,
              y: 0,
              duration: 0.75,
              ease: 'power3.out',
              stagger: 0.09,
              clearProps: 'transform,opacity,visibility',
            }),
        }),
      );
    };

    process();
    const observer = new MutationObserver(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        process();
        ScrollTrigger.refresh();
      }, 60);
    });
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
      triggers.forEach((t) => t.kill());
      document.querySelectorAll<HTMLElement>('[data-reveal-ready]').forEach((el) => {
        el.removeAttribute('data-reveal-ready');
        gsap.set(el, { clearProps: 'transform,opacity,visibility' });
      });
    };
  }, [pathname]);

  return null;
}
