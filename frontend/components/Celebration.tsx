'use client';

import React, { useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { CheckCircle2 } from 'lucide-react';
import { prefersReducedMotion } from '@/lib/motion';

const COLORS = ['#176B45', '#2E9D68', '#E07A2E', '#F4A340', '#8FD3AE'];
const PIECES = 28;

/** Check mark that pops in with a burst of little leaves around it. Static under reduced motion. */
export function Celebration() {
  const rootRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!rootRef.current || prefersReducedMotion()) return;
    const ctx = gsap.context(() => {
      gsap.from('[data-check]', { scale: 0.3, autoAlpha: 0, duration: 0.7, ease: 'back.out(2.2)' });
      gsap.utils.toArray<HTMLElement>('[data-piece]').forEach((el, i) => {
        const angle = (i / PIECES) * Math.PI * 2 + gsap.utils.random(-0.2, 0.2);
        const dist = gsap.utils.random(70, 150);
        gsap.fromTo(
          el,
          { x: 0, y: 0, scale: 0, rotation: 0, autoAlpha: 1 },
          {
            x: Math.cos(angle) * dist,
            y: Math.sin(angle) * dist + 40,
            scale: gsap.utils.random(0.7, 1.2),
            rotation: gsap.utils.random(-220, 220),
            autoAlpha: 0,
            duration: gsap.utils.random(1.1, 1.6),
            ease: 'power3.out',
            delay: 0.15,
          },
        );
      });
    }, rootRef);
    return () => ctx.revert();
  }, []);

  return (
    <div ref={rootRef} className="relative w-16 h-16 mx-auto" aria-hidden="true">
      {Array.from({ length: PIECES }).map((_, i) => (
        <span
          key={i}
          data-piece
          className="absolute left-1/2 top-1/2 -ml-1.5 -mt-1 w-3 h-2 rounded-[60%_10%_60%_10%] opacity-0"
          style={{ backgroundColor: COLORS[i % COLORS.length] }}
        />
      ))}
      <div data-check className="relative w-16 h-16 rounded-full bg-provecho-light text-provecho-primary flex items-center justify-center">
        <CheckCircle2 className="w-10 h-10" />
      </div>
    </div>
  );
}
