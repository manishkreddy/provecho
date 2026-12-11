'use client';

import React, { useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { Utensils, Users, Truck, Search, HandHeart, PackageCheck } from 'lucide-react';
import { useApp } from './AppContext';
import { prefersReducedMotion } from '@/lib/motion';

/** 3-step walkthrough below the hero that follows the selected role (spec §3.3.3). */
export function RoleWalkthrough() {
  const { t, role } = useApp();
  const listRef = useRef<HTMLOListElement>(null);
  const first = useRef(true);

  useLayoutEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (prefersReducedMotion() || !listRef.current) return;
    const items = listRef.current.querySelectorAll('li');
    const tween = gsap.fromTo(
      items,
      { autoAlpha: 0, y: 18 },
      { autoAlpha: 1, y: 0, duration: 0.6, ease: 'back.out(1.2)', stagger: 0.08, clearProps: 'transform' },
    );
    return () => {
      tween.kill();
    };
  }, [role]);

  const steps =
    role === 'donor'
      ? [
          { title: t.donorStep1Title, desc: t.donorStep1Desc, Icon: Utensils },
          { title: t.donorStep2Title, desc: t.donorStep2Desc, Icon: Users },
          { title: t.donorStep3Title, desc: t.donorStep3Desc, Icon: Truck },
        ]
      : [
          { title: t.receiverStep1Title, desc: t.receiverStep1Desc, Icon: Search },
          { title: t.receiverStep2Title, desc: t.receiverStep2Desc, Icon: HandHeart },
          { title: t.receiverStep3Title, desc: t.receiverStep3Desc, Icon: PackageCheck },
        ];

  const accent = role === 'donor';

  return (
    <section aria-labelledby="walkthrough-title" className="relative z-10 w-full max-w-[1400px] mx-auto px-[4%] py-10">
      <h2 data-reveal id="walkthrough-title" className="text-[clamp(1.75rem,3vw,2.5rem)] text-provecho-text mb-6">
        {t.walkthroughTitle}
      </h2>
      <ol ref={listRef} className="grid grid-cols-1 md:grid-cols-3 gap-5" aria-live="polite">
        {steps.map(({ title, desc, Icon }, i) => (
          <li key={`${role}-${i}`} className="card p-6 relative overflow-hidden">
            <span
              className={`absolute -right-3 -top-6 font-display text-[7rem] leading-none font-semibold select-none ${
                accent ? 'text-provecho-light' : 'text-provecho-accentTint'
              }`}
              aria-hidden="true"
            >
              {i + 1}
            </span>
            <div className="relative space-y-3">
              <span
                className={`inline-flex w-12 h-12 rounded-2xl items-center justify-center ${
                  accent ? 'bg-provecho-primary text-white' : 'bg-provecho-accent text-white'
                }`}
              >
                <Icon className="w-6 h-6" aria-hidden="true" />
              </span>
              <h3 className="text-xl font-bold text-provecho-text">
                <span className="sr-only">Step </span>
                {i + 1}. {title}
              </h3>
              <p className="text-provecho-muted leading-relaxed">{desc}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
