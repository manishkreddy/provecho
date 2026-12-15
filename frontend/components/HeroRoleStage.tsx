'use client';

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { Clock, HandHeart, Building2, ShieldCheck, UtensilsCrossed, Soup } from 'lucide-react';
import { useApp, HeroRole } from './AppContext';
import { prefersReducedMotion } from '@/lib/motion';

const GLOW: Record<HeroRole, string> = {
  donor: 'rgba(46, 157, 104, 0.14)',
  receiver: 'rgba(224, 122, 46, 0.12)',
};

const PREVIEW_IMG: Record<HeroRole, string> = {
  donor: 'https://images.unsplash.com/photo-1555244162-803834f70033?auto=format&fit=crop&w=900&q=75',
  receiver: 'https://images.unsplash.com/photo-1593113598332-cd288d649433?auto=format&fit=crop&w=900&q=75',
};

const PREVIEW_ALT: Record<HeroRole, string> = {
  donor: 'Freshly cooked food ready to be shared',
  receiver: 'A meal being served to people who need it',
};

/** Right-hand hero stage: role switcher cards + staged live preview card (spec §3.3). */
export function HeroRoleStage() {
  const { t, role, setRole } = useApp();
  const stageRef = useRef<HTMLDivElement>(null);
  const tiltRef = useRef<HTMLDivElement>(null);
  const sheenRef = useRef<HTMLDivElement>(null);

  // Gentle 3D tilt + light sheen that follows the pointer over the preview card.
  useEffect(() => {
    const el = tiltRef.current;
    if (!el || prefersReducedMotion() || !window.matchMedia('(hover: hover)').matches) return;
    const rx = gsap.quickTo(el, 'rotationX', { duration: 0.6, ease: 'power3.out' });
    const ry = gsap.quickTo(el, 'rotationY', { duration: 0.6, ease: 'power3.out' });
    gsap.set(el, { transformPerspective: 900, transformOrigin: 'center center' });
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      ry((px - 0.5) * 10);
      rx(-(py - 0.5) * 8);
      if (sheenRef.current) {
        sheenRef.current.style.opacity = '1';
        sheenRef.current.style.background = `radial-gradient(circle at ${px * 100}% ${py * 100}%, rgba(255,255,255,0.35), rgba(255,255,255,0) 55%)`;
      }
    };
    const onLeave = () => {
      rx(0);
      ry(0);
      if (sheenRef.current) sheenRef.current.style.opacity = '0';
    };
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerleave', onLeave);
    return () => {
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
      gsap.set(el, { clearProps: 'transform' });
    };
  }, []);
  const [imgFailed, setImgFailed] = useState<Record<HeroRole, boolean>>({ donor: false, receiver: false });
  const first = useRef(true);

  useLayoutEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const body = document.body;
    if (prefersReducedMotion()) {
      gsap.set(body, { clearProps: '--glow-inner' });
      return;
    }
    const tl = gsap.timeline();
    tl.fromTo(
      body,
      { '--glow-inner': GLOW[role === 'donor' ? 'receiver' : 'donor'] },
      { '--glow-inner': GLOW[role], duration: 0.8, ease: 'power2.inOut', clearProps: '--glow-inner' },
      0,
    );
    if (stageRef.current) {
      tl.fromTo(
        stageRef.current,
        { scale: 0.92, autoAlpha: 0, y: 14 },
        { scale: 1, autoAlpha: 1, y: 0, duration: 0.8, ease: 'back.out(1.2)' },
        0,
      );
    }
    return () => {
      tl.kill();
    };
  }, [role]);

  const roles: { key: HeroRole; title: string; desc: string; Icon: typeof HandHeart }[] = [
    { key: 'donor', title: t.roleDonorTitle, desc: t.roleDonorDesc, Icon: HandHeart },
    { key: 'receiver', title: t.roleReceiverTitle, desc: t.roleReceiverDesc, Icon: Building2 },
  ];

  const isDonor = role === 'donor';

  return (
    <div className="relative">
      <p id="role-question" className="text-sm font-bold uppercase tracking-[0.08em] text-provecho-muted mb-3">
        {t.roleQuestion}
      </p>
      <div className="grid grid-cols-2 gap-3" role="group" aria-labelledby="role-question">
        {roles.map(({ key, title, desc, Icon }) => {
          const active = role === key;
          const tone = key === 'donor' ? 'forest' : 'marigold';
          return (
            <button
              key={key}
              type="button"
              data-role={key}
              aria-pressed={active}
              onClick={() => setRole(key)}
              className={`group text-left rounded-[22px] p-4 min-h-[3rem] border-2 transition-[background-color,border-color,box-shadow,transform] duration-300 ${
                active
                  ? tone === 'forest'
                    ? 'bg-provecho-primary border-provecho-primary text-white shadow-[0_14px_30px_rgba(23,107,69,0.25)]'
                    : 'bg-provecho-accentTint border-provecho-accent text-provecho-text shadow-[0_14px_30px_rgba(224,122,46,0.22)]'
                  : 'bg-white/80 border-provecho-border text-provecho-text hover:border-provecho-borderStrong hover:-translate-y-0.5'
              }`}
            >
              <span
                className={`inline-flex w-10 h-10 rounded-full items-center justify-center mb-2.5 ${
                  active
                    ? tone === 'forest'
                      ? 'bg-white/15 text-white'
                      : 'bg-provecho-accent text-white'
                    : 'bg-provecho-tint text-provecho-primary'
                }`}
              >
                <Icon className="w-5 h-5" aria-hidden="true" />
              </span>
              <span className="block font-bold leading-snug">{title}</span>
              <span
                className={`block text-[0.85rem] mt-1 leading-snug ${
                  active && tone === 'forest' ? 'text-white' : 'text-provecho-muted'
                }`}
              >
                {desc}
              </span>
            </button>
          );
        })}
      </div>

      <div ref={tiltRef} className="mt-5 will-change-transform">
      <div
        ref={stageRef}
        className="relative rounded-[28px] bg-white p-3 shadow-[0_30px_60px_rgba(28,36,31,0.12)] ring-1 ring-provecho-border"
        aria-live="polite"
      >
        <div
          ref={sheenRef}
          className="pointer-events-none absolute inset-0 z-20 rounded-[28px] opacity-0 transition-opacity duration-300"
          aria-hidden="true"
        />
        <div className="relative aspect-[16/11] rounded-[20px] overflow-hidden bg-gradient-to-br from-provecho-light via-provecho-tint to-provecho-accentTint">
          {!imgFailed[role] ? (
            <img
              key={role}
              src={PREVIEW_IMG[role]}
              alt={PREVIEW_ALT[role]}
              className="w-full h-full object-cover"
              onError={() => setImgFailed((s) => ({ ...s, [role]: true }))}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-provecho-primary/35">
              {isDonor ? <UtensilsCrossed className="w-20 h-20" aria-hidden="true" /> : <Soup className="w-20 h-20" aria-hidden="true" />}
            </div>
          )}
          <span
            className={`absolute left-3 top-3 inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-sm font-bold shadow-md ${
              isDonor ? 'bg-white text-provecho-primaryDark' : 'bg-provecho-accentTint text-provecho-accentText'
            }`}
          >
            <span className="relative flex w-2.5 h-2.5">
              <span
                className={`absolute inset-0 rounded-full motion-safe:animate-ping opacity-60 ${
                  isDonor ? 'bg-provecho-secondary' : 'bg-provecho-accent'
                }`}
              />
              <span className={`relative w-2.5 h-2.5 rounded-full ${isDonor ? 'bg-provecho-secondary' : 'bg-provecho-accent'}`} />
            </span>
            {isDonor ? t.previewDonorBadge : t.previewReceiverBadge}
          </span>
          <span className="absolute right-3 top-3 rounded-full bg-provecho-text/80 text-white px-2.5 py-1 text-xs font-semibold">
            {t.demoBadge}
          </span>
        </div>
        <div className="flex items-center justify-between gap-3 px-2 pt-3 pb-1">
          <div>
            <p className="font-bold text-provecho-text leading-snug">
              {isDonor ? t.previewDonorTitle : t.previewReceiverTitle}
            </p>
            <p className="text-sm text-provecho-muted">{isDonor ? t.previewDonorMeta : t.previewReceiverMeta}</p>
          </div>
          <span
            className={`shrink-0 inline-flex items-center justify-center w-11 h-11 rounded-full ${
              isDonor ? 'bg-provecho-light text-provecho-primary' : 'bg-provecho-accentTint text-provecho-accentText'
            }`}
          >
            {isDonor ? <Clock className="w-5 h-5" aria-hidden="true" /> : <ShieldCheck className="w-5 h-5" aria-hidden="true" />}
          </span>
        </div>
      </div>
      </div>
    </div>
  );
}
