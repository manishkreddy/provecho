'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ShieldCheck, Clock, Lock, Languages, Type, Map as MapIcon } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { HeroRoleStage } from '@/components/HeroRoleStage';
import { RoleWalkthrough } from '@/components/RoleWalkthrough';
import { PickupTracker } from '@/components/PickupTracker';

const HOUR = 3600_000;

export default function HowItWorksPage() {
  const [stage, setStage] = useState(2);
  // Demo clock times are filled in after mount: this page is pre-rendered at build time, and
  // rendering Date.now() on the server made the HTML disagree with the browser (hydration error).
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => setNow(Date.now()), []);
  const actions = ['Request This Food', 'Approve Request', 'Confirm Pickup', 'Confirm Handover'];

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1">
        <section className="w-full max-w-[1400px] mx-auto px-[4%] pt-14 pb-6 grid grid-cols-1 lg:grid-cols-[1.1fr_1fr] gap-12 items-center">
          <div className="space-y-5">
            <h1 className="text-[clamp(2.5rem,4.6vw,4rem)] text-provecho-text max-w-[16ch]">
              From a full kitchen to a full plate.
            </h1>
            <p className="text-[1.15rem] text-provecho-muted max-w-[52ch]">
              Provecho connects people with extra food to verified shelters, NGOs and community kitchens nearby. Pick
              your role to see the steps.
            </p>
          </div>
          <HeroRoleStage />
        </section>

        <RoleWalkthrough />

        <section className="w-full max-w-[1400px] mx-auto px-[4%] py-10 space-y-5" aria-labelledby="tracker-title">
          <div>
            <h2 id="tracker-title" className="text-[clamp(1.75rem,3vw,2.5rem)] text-provecho-text">
              Follow every pickup
            </h2>
            <p className="mt-2 text-provecho-muted max-w-[60ch]">
              Donors and receivers see the same five steps, with the time of each one and a single clear next action.
              Try it below.
            </p>
          </div>
          <PickupTracker
            title="Vegetable Pulao & Dal Tadka • 35 meal portions"
            isDemo
            stage={stage}
            timestamps={[0, 1, 2, 3, 4].map((i) => (i <= stage && now !== null ? new Date(now - (4 - i) * 0.5 * HOUR).toISOString() : null))}
            nextAction={
              stage < 4
                ? { label: actions[stage], onClick: () => setStage((s) => Math.min(4, s + 1)) }
                : { label: 'Start again', onClick: () => setStage(0) }
            }
          />
        </section>

        <section className="w-full max-w-[1400px] mx-auto px-[4%] py-10" aria-labelledby="care-title">
          <h2 id="care-title" className="text-[clamp(1.75rem,3vw,2.5rem)] text-provecho-text mb-6">
            Built for everyone
          </h2>
          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[
              { Icon: ShieldCheck, title: 'Verified receivers only', desc: 'Organisations are checked by our team before they can request food.' },
              { Icon: Clock, title: 'Safe-to-eat timers', desc: 'Every listing shows until when it is safe. Expired food leaves the feed automatically.' },
              { Icon: Lock, title: 'Private addresses', desc: 'Only the area name is public. The full address is shared after the donor approves.' },
              { Icon: Languages, title: 'Your language', desc: 'Use Provecho in English, ಕನ್ನಡ or हिन्दी from the top bar.' },
              { Icon: Type, title: 'Bigger text in one tap', desc: 'Use A, A+ or A++ to make every page easier to read.' },
              { Icon: MapIcon, title: 'Maps are optional', desc: 'Every food listing is available as a simple list. The map is an extra.' },
            ].map(({ Icon, title, desc }) => (
              <li key={title} className="card p-6 space-y-2">
                <Icon className="w-7 h-7 text-provecho-primary" aria-hidden="true" />
                <p className="font-bold text-lg">{title}</p>
                <p className="text-provecho-muted leading-relaxed">{desc}</p>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-4 mt-10">
            <Link href="/donate" className="btn-primary">Donate Food</Link>
            <Link href="/find-food" className="btn-secondary">Find Food</Link>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
