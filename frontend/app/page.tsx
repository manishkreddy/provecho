'use client';

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { gsap } from 'gsap';
import Link from 'next/link';
import { Plus, Soup, Check, ShieldCheck, Clock, Lock, HelpCircle, ArrowRight, MapPin } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { FoodCard } from '@/components/FoodCard';
import { BotanicalLayer } from '@/components/BotanicalLayer';
import { HeroRoleStage } from '@/components/HeroRoleStage';
import { RoleWalkthrough } from '@/components/RoleWalkthrough';
import { NgoCarousel } from '@/components/NgoCarousel';
import { useApp } from '@/components/AppContext';
import { apiRequest } from '@/services/api';
import { Listing, demoListings, mapApiListing, quantityLabel, formatTimeLeft, withDemoFallback } from '@/lib/listings';
import { prefersReducedMotion } from '@/lib/motion';

const FoodMap = dynamic(() => import('@/components/FoodMap').then((m) => m.FoodMap), {
  ssr: false,
  loading: () => <div className="h-full rounded-[24px] bg-provecho-light animate-pulse" />,
});

export default function LandingPage() {
  const { t } = useApp();
  const [nearby, setNearby] = useState<Listing[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const heroRef = useRef<HTMLDivElement>(null);
  const featured = nearby.slice(0, 3);

  useEffect(() => {
    apiRequest<{ items: any[] }>('/listings/nearby?limit=8')
      .then((res) => setNearby(withDemoFallback((res.items || []).map(mapApiListing)).items))
      .catch(() => setNearby(demoListings()));
  }, []);

  // Hero entrance: headline rises word by word, then the rest follows.
  useLayoutEffect(() => {
    if (!heroRef.current || prefersReducedMotion()) return;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
      tl.from('[data-hero="eyebrow"]', { autoAlpha: 0, y: 12, duration: 0.5 })
        .from('[data-word]', { yPercent: 110, duration: 0.8, stagger: 0.07 }, '-=0.2')
        .from('[data-hero="fade"]', { autoAlpha: 0, y: 18, duration: 0.6, stagger: 0.1 }, '-=0.45')
        .from('[data-hero="stage"]', { autoAlpha: 0, x: 30, duration: 0.8, ease: 'back.out(1.2)' }, 0.35);
    }, heroRef);
    return () => ctx.revert();
  }, []);

  return (
    <div className="flex flex-col min-h-screen">
      <Navbar />

      <main id="main-content" className="flex-1">
        {/* HERO: background depth layer + editorial column + interactive stage */}
        <section className="relative overflow-hidden" aria-labelledby="hero-title">
          <BotanicalLayer />

          <div ref={heroRef} className="relative z-10 w-full max-w-[1400px] mx-auto px-[4%] pt-14 sm:pt-20 pb-10 grid grid-cols-1 lg:grid-cols-[1.1fr_1fr] gap-12 lg:gap-16 items-center">
            <div className="space-y-7">
              <span data-hero="eyebrow" className="inline-flex items-center gap-2 rounded-full bg-provecho-light text-provecho-primary px-4 py-2 text-sm font-bold">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                {t.heroEyebrow}
              </span>

              <h1 id="hero-title" className="text-[clamp(2.75rem,5.2vw,4.75rem)] text-provecho-text max-w-[14ch]">
                {t.heroTitle.split(' ').map((word, i) => (
                  <React.Fragment key={`${word}-${i}`}>
                    <span className="inline-block overflow-hidden align-bottom pb-[0.08em] -mb-[0.08em]">
                      <span data-word className="inline-block">
                        {word}
                      </span>
                    </span>{' '}
                  </React.Fragment>
                ))}
              </h1>

              <p data-hero="fade" className="text-[1.15rem] text-provecho-muted max-w-[48ch]">{t.heroSubtitle}</p>

              <div data-hero="fade" className="flex flex-wrap gap-4">
                <Link href="/donate" className="btn-primary !pl-2.5 text-[1.05rem]">
                  <span className="inline-flex w-9 h-9 rounded-full bg-provecho-accent items-center justify-center">
                    <Plus className="w-5 h-5" strokeWidth={3} aria-hidden="true" />
                  </span>
                  {t.heroCtaDonate}
                </Link>
                <Link href="/find-food" className="btn-secondary text-[1.05rem]">
                  <Soup className="w-5 h-5" aria-hidden="true" />
                  {t.heroCtaFind}
                </Link>
              </div>

              <ul data-hero="fade" className="flex flex-wrap gap-x-5 gap-y-2 pt-1 text-[0.95rem] font-semibold text-provecho-text" aria-label="Safety promises">
                {[t.trustVerified, t.trustTimers, t.trustPrivate].map((label) => (
                  <li key={label} className="inline-flex items-center gap-2">
                    <span className="inline-flex w-6 h-6 rounded-full bg-provecho-primary text-white items-center justify-center">
                      <Check className="w-3.5 h-3.5" strokeWidth={3} aria-hidden="true" />
                    </span>
                    {label}
                  </li>
                ))}
              </ul>
            </div>

            <div data-hero="stage">
              <HeroRoleStage />
            </div>
          </div>
        </section>

        <RoleWalkthrough />

        {/* FOOD NEAR YOU */}
        <section className="w-full max-w-[1400px] mx-auto px-[4%] py-12" aria-labelledby="nearby-title">
          <div data-reveal className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <h2 id="nearby-title" className="text-[clamp(1.75rem,3vw,2.5rem)] text-provecho-text">
                {t.nearbyTitle}
              </h2>
              <p className="mt-2 text-provecho-muted max-w-[60ch]">{t.nearbySubtitle}</p>
            </div>
            <Link href="/find-food" className="btn-secondary">
              {t.viewAll}
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
          <ul className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {featured.map((l) => (
              <li key={l.id} data-reveal>
                <FoodCard listing={l} />
              </li>
            ))}
          </ul>
        </section>

        <NgoCarousel />

        {/* MAP PREVIEW */}
        <section className="w-full max-w-[1400px] mx-auto px-[4%] py-12" aria-labelledby="map-title">
          <div data-reveal className="card overflow-hidden grid grid-cols-1 lg:grid-cols-[minmax(320px,420px)_1fr]">
            <div className="p-6 sm:p-8 space-y-5">
              <div>
                <h2 id="map-title" className="text-[clamp(1.6rem,2.6vw,2.2rem)] text-provecho-text">
                  Food on the map right now
                </h2>
                <p className="mt-2 text-provecho-muted">Pins show the area only. Hover or tap one to see what it is.</p>
              </div>
              <ul className="space-y-2" aria-label="Food on the map">
                {nearby.slice(0, 5).map((l, i) => (
                  <li key={l.id}>
                    <Link
                      href={`/food/${l.id}`}
                      onMouseEnter={() => setActiveId(l.id)}
                      onMouseLeave={() => setActiveId(null)}
                      onFocus={() => setActiveId(l.id)}
                      onBlur={() => setActiveId(null)}
                      className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 min-h-[3rem] transition-colors ${
                        activeId === l.id ? 'bg-provecho-light' : 'hover:bg-provecho-tint'
                      }`}
                    >
                      <span className="shrink-0 w-8 h-8 rounded-full bg-provecho-primary text-white text-sm font-bold flex items-center justify-center">
                        {i + 1}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold text-provecho-text truncate">{l.title}</span>
                        <span className="block text-sm text-provecho-muted truncate">
                          {quantityLabel(l.availableQuantity, l.quantityUnit)} • {l.approximateArea} • {formatTimeLeft(l.safeUntil)} {t.left}
                        </span>
                      </span>
                      {l.isDemo && <span className="tag !text-xs shrink-0">{t.demoBadge}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
              <Link href="/find-food?view=map" className="btn-secondary">
                <MapPin className="w-4 h-4" aria-hidden="true" />
                Open the full map
              </Link>
            </div>
            <div className="h-[340px] lg:h-auto lg:min-h-[460px] p-3 lg:pl-0">
              <FoodMap
                listings={nearby.slice(0, 10)}
                activeId={activeId}
                onPinHover={setActiveId}
                onPinClick={(id) => setActiveId(id)}
                className="h-full"
              />
            </div>
          </div>
        </section>

        {/* TRUST */}
        <section className="w-full max-w-[1400px] mx-auto px-[4%] py-12" aria-labelledby="trust-title">
          <div data-reveal className="rounded-[36px] bg-provecho-primaryDark text-white p-8 sm:p-12 grid grid-cols-1 lg:grid-cols-[1fr_1.2fr] gap-10 items-center">
            <div className="space-y-4">
              <h2 id="trust-title" className="text-[clamp(1.75rem,3vw,2.6rem)]">
                Safety, privacy and care at every step
              </h2>
              <p className="text-[#CFE3D6] leading-relaxed max-w-[50ch]">
                Every food receiver is checked before they can request food. Donors record when food was made, how
                long it is safe, how it is stored, and what allergens it has.
              </p>
            </div>
            <ul className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                { Icon: ShieldCheck, title: 'Verified receivers', desc: 'Shelters and NGOs are reviewed before they can request food.' },
                { Icon: Clock, title: 'Safe-to-eat timers', desc: 'Food disappears from the feed once its safe time has passed.' },
                { Icon: Lock, title: 'Private addresses', desc: 'Only the area is shown until you approve a receiver.' },
              ].map(({ Icon, title, desc }) => (
                <li key={title} data-reveal className="rounded-[22px] bg-white/[0.08] ring-1 ring-white/15 p-5 space-y-2">
                  <Icon className="w-6 h-6 text-[#F4A340]" aria-hidden="true" />
                  <p className="font-bold">{title}</p>
                  <p className="text-sm text-[#CFE3D6] leading-relaxed">{desc}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="max-w-3xl mx-auto px-[4%] py-12" aria-labelledby="faq-title">
          <h2 data-reveal id="faq-title" className="flex items-center gap-3 text-[clamp(1.6rem,2.6vw,2.2rem)] text-provecho-text mb-6">
            <HelpCircle className="w-7 h-7 text-provecho-primary" aria-hidden="true" />
            Common questions
          </h2>
          <div className="space-y-3">
            {[
              {
                q: 'Who can donate food on Provecho?',
                a: 'Individuals, restaurants, hotels, caterers, wedding organisers, and college or office cafeterias can donate safe surplus food.',
              },
              {
                q: 'How are food receivers verified?',
                a: 'NGOs, shelters, orphanages and community kitchens share their registration details when they join. Our team checks them before they can request food.',
              },
              {
                q: 'Do I need a volunteer for every pickup?',
                a: 'No. Verified receivers with transport can collect directly from the donor, or ask a nearby volunteer to help.',
              },
            ].map((faq) => (
              <details key={faq.q} data-reveal className="card px-6 py-4 group">
                <summary className="min-h-[3rem] font-bold text-provecho-text cursor-pointer list-none flex items-center justify-between gap-4">
                  <span>{faq.q}</span>
                  <span className="text-provecho-primary font-bold text-2xl transition-transform group-open:rotate-45" aria-hidden="true">
                    +
                  </span>
                </summary>
                <p className="pb-2 text-provecho-muted leading-relaxed">{faq.a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
