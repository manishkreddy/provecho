'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Plus, Soup, Check, ShieldCheck, Clock, Lock, HelpCircle, ArrowRight } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { FoodCard } from '@/components/FoodCard';
import { BotanicalLayer } from '@/components/BotanicalLayer';
import { HeroRoleStage } from '@/components/HeroRoleStage';
import { RoleWalkthrough } from '@/components/RoleWalkthrough';
import { useApp } from '@/components/AppContext';
import { apiRequest } from '@/services/api';
import { Listing, demoListings, mapApiListing } from '@/lib/listings';

export default function LandingPage() {
  const { t } = useApp();
  const [featured, setFeatured] = useState<Listing[]>([]);

  useEffect(() => {
    apiRequest<{ items: any[] }>('/listings/nearby?limit=3')
      .then((res) => {
        const items = (res.items || []).map(mapApiListing);
        setFeatured(items.length ? items : demoListings().slice(0, 3));
      })
      .catch(() => setFeatured(demoListings().slice(0, 3)));
  }, []);

  return (
    <div className="flex flex-col min-h-screen">
      <Navbar />

      <main id="main-content" className="flex-1">
        {/* HERO: background depth layer + editorial column + interactive stage */}
        <section className="relative overflow-hidden" aria-labelledby="hero-title">
          <BotanicalLayer />

          <div className="relative z-10 w-full max-w-[1400px] mx-auto px-[4%] pt-14 sm:pt-20 pb-10 grid grid-cols-1 lg:grid-cols-[1.1fr_1fr] gap-12 lg:gap-16 items-center">
            <div className="space-y-7">
              <span className="inline-flex items-center gap-2 rounded-full bg-provecho-light text-provecho-primary px-4 py-2 text-sm font-bold">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                {t.heroEyebrow}
              </span>

              <h1 id="hero-title" className="text-[clamp(2.75rem,5.2vw,4.75rem)] text-provecho-text max-w-[14ch]">
                {t.heroTitle}
              </h1>

              <p className="text-[1.15rem] text-provecho-muted max-w-[48ch]">{t.heroSubtitle}</p>

              <div className="flex flex-wrap gap-4">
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

              <ul className="flex flex-wrap gap-x-5 gap-y-2 pt-1 text-[0.95rem] font-semibold text-provecho-text" aria-label="Safety promises">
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

            <HeroRoleStage />
          </div>
        </section>

        <RoleWalkthrough />

        {/* FOOD NEAR YOU */}
        <section className="w-full max-w-[1400px] mx-auto px-[4%] py-12" aria-labelledby="nearby-title">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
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
              <li key={l.id}>
                <FoodCard listing={l} />
              </li>
            ))}
          </ul>
        </section>

        {/* TRUST */}
        <section className="w-full max-w-[1400px] mx-auto px-[4%] py-12" aria-labelledby="trust-title">
          <div className="rounded-[36px] bg-provecho-primaryDark text-white p-8 sm:p-12 grid grid-cols-1 lg:grid-cols-[1fr_1.2fr] gap-10 items-center">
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
                <li key={title} className="rounded-[22px] bg-white/[0.08] ring-1 ring-white/15 p-5 space-y-2">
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
          <h2 id="faq-title" className="flex items-center gap-3 text-[clamp(1.6rem,2.6vw,2.2rem)] text-provecho-text mb-6">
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
              <details key={faq.q} className="card px-6 py-4 group">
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
