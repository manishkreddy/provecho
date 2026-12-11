'use client';

import React, { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { prefersReducedMotion } from '@/lib/motion';

function BasilLeaf() {
  return (
    <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
      <path d="M18 104C22 58 52 20 104 14C102 66 70 100 18 104Z" fill="#2E9D68" />
      <path d="M18 104C44 78 66 54 96 22" stroke="#176B45" strokeWidth="3" strokeLinecap="round" fill="none" />
      <path d="M44 78L40 58M58 62L58 42M72 48L76 32M52 72L70 72M66 56L84 54" stroke="#176B45" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function WheatSprig() {
  return (
    <svg viewBox="0 0 80 160" className="w-full h-full" aria-hidden="true">
      <path d="M40 156V30" stroke="#B9852F" strokeWidth="3" strokeLinecap="round" />
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i} transform={`translate(0 ${i * 22})`}>
          <ellipse cx="29" cy="40" rx="8" ry="14" transform="rotate(-30 29 40)" fill="#E0B25A" />
          <ellipse cx="51" cy="40" rx="8" ry="14" transform="rotate(30 51 40)" fill="#E0B25A" />
        </g>
      ))}
      <ellipse cx="40" cy="22" rx="7" ry="14" fill="#E0B25A" />
    </svg>
  );
}

function CitrusSlice() {
  return (
    <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
      <circle cx="60" cy="60" r="54" fill="#E07A2E" />
      <circle cx="60" cy="60" r="46" fill="#FBD38D" />
      {Array.from({ length: 8 }).map((_, i) => (
        <path
          key={i}
          d="M60 60 L60 20 A40 40 0 0 1 88.3 31.7 Z"
          transform={`rotate(${i * 45} 60 60)`}
          fill="#F6AD55"
          stroke="#FBD38D"
          strokeWidth="4"
          strokeLinejoin="round"
        />
      ))}
      <circle cx="60" cy="60" r="5" fill="#FBD38D" />
    </svg>
  );
}

const ACCENTS = [
  { C: BasilLeaf, cls: 'left-[-2%] top-[6%] w-28 sm:w-36', period: 11, depth: 1 },
  { C: WheatSprig, cls: 'right-[2%] top-[2%] w-16 sm:w-20 h-40', period: 13, depth: 0.7 },
  { C: CitrusSlice, cls: 'left-[4%] bottom-[2%] w-20 sm:w-24', period: 9, depth: 1.2 },
  { C: BasilLeaf, cls: 'right-[-1%] bottom-[8%] w-24 sm:w-28 rotate-[140deg]', period: 12, depth: 0.85 },
];

/**
 * Background depth layer: botanical accents that drift on slow sine loops and respond
 * to cursor parallax. Entirely static under prefers-reduced-motion.
 */
export function BotanicalLayer() {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    let ctx: gsap.Context | null = null;
    let onMove: ((e: PointerEvent) => void) | null = null;

    const start = () => {
      ctx = gsap.context(() => {
        const drifters = gsap.utils.toArray<HTMLElement>('[data-drift]', root);
        drifters.forEach((el) => {
          const period = Number(el.dataset.period) || 11;
          gsap.to(el, { y: 14, duration: period / 2, ease: 'sine.inOut', yoyo: true, repeat: -1 });
          gsap.fromTo(
            el,
            { rotation: -8 },
            { rotation: 8, duration: (period * 1.15) / 2, ease: 'sine.inOut', yoyo: true, repeat: -1 },
          );
        });

        const movers = gsap.utils.toArray<HTMLElement>('[data-parallax]', root).map((el) => ({
          depth: Number(el.dataset.parallax) || 1,
          x: gsap.quickTo(el, 'x', { duration: 0.9, ease: 'power3.out' }),
          y: gsap.quickTo(el, 'y', { duration: 0.9, ease: 'power3.out' }),
        }));
        onMove = (e: PointerEvent) => {
          // currentMouse in -1..1 from the viewport centre
          const mx = (e.clientX / window.innerWidth) * 2 - 1;
          const my = (e.clientY / window.innerHeight) * 2 - 1;
          movers.forEach((m) => {
            m.x(mx * -18 * m.depth);
            m.y(my * -12 * m.depth);
          });
        };
        window.addEventListener('pointermove', onMove, { passive: true });
      }, root);
    };

    const stop = () => {
      if (onMove) window.removeEventListener('pointermove', onMove);
      onMove = null;
      ctx?.revert();
      ctx = null;
    };

    if (!prefersReducedMotion()) start();
    const onChange = () => (mq.matches ? stop() : start());
    mq.addEventListener('change', onChange);
    return () => {
      mq.removeEventListener('change', onChange);
      stop();
    };
  }, []);

  return (
    <div ref={rootRef} className="absolute inset-0 z-0 pointer-events-none overflow-hidden" aria-hidden="true">
      {ACCENTS.map(({ C, cls, period, depth }, i) => (
        <div key={i} data-parallax={depth} className={`absolute opacity-[0.28] ${cls}`}>
          <div data-drift data-period={period} className="w-full h-full">
            <C />
          </div>
        </div>
      ))}
    </div>
  );
}
