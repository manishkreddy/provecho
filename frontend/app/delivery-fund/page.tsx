'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Fuel, Package, HandCoins, Scale } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { FormAlert } from '@/components/FormAlert';
import { apiRequest } from '@/services/api';
import { COST_SHARING_RULE, rupees } from '@/lib/costs';
import { DELIVERY_CHOICES } from '@/lib/logistics';

type Settings = {
  fuel_price_per_litre: number;
  fuel_price_updated_at: string;
  mileage_two_wheeler: number;
  mileage_car: number;
  mileage_van: number;
  road_distance_factor: number;
  routing_provider?: string | null;
  round_trip: boolean;
  packaging_items: { id: string; name: string; unit_cost: number }[];
};

type Fund = {
  contributions: number;
  reserved: number;
  paid_out: number;
  available: number;
  deliveries_supported: number;
  entries: { entry_type: string; amount: number; sponsor: string | null; created_at: string }[];
};

const ENTRY_LABEL: Record<string, string> = {
  contribution: 'Contribution',
  allocation: 'Set aside for a delivery',
  release: 'Returned (delivery did not happen)',
  payout: 'Paid out for a delivery',
};

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Public page: how delivery costs are worked out, and the community delivery fund's books. */
export default function DeliveryFundPage() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [fund, setFund] = useState<Fund | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    Promise.all([apiRequest<Settings>('/costs/settings'), apiRequest<Fund>('/costs/fund')])
      .then(([s, f]) => {
        setSettings(s);
        setFund(f);
      })
      .catch(() => setError(true));
  }, []);

  const example = settings
    ? Math.round(((5 * settings.road_distance_factor * (settings.round_trip ? 2 : 1)) / settings.mileage_two_wheeler) * settings.fuel_price_per_litre)
    : null;

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 w-full max-w-5xl mx-auto px-[4%] pt-10 pb-12 space-y-10">
        <header className="space-y-3">
          <h1 className="text-[clamp(2.2rem,4vw,3.4rem)] text-provecho-text">Free food. No commission.</h1>
          <p className="text-lg text-provecho-muted max-w-3xl">
            Donated food always costs ₹0 and Provecho takes ₹0 in commission or fees. When a volunteer delivers, the only
            charge is the fuel, and the NGO sees the estimate before it confirms. This page shows how we estimate it and where
            community fund money goes.
          </p>
        </header>

        {error && <FormAlert tone="error">We couldn&apos;t load the figures right now. Please try again later.</FormAlert>}

        <section className="grid sm:grid-cols-2 gap-4" aria-label="How costs are estimated">
          <div className="card p-6 space-y-2">
            <h2 className="text-xl font-bold flex items-center gap-2"><Fuel className="w-5 h-5 text-provecho-primary" aria-hidden="true" /> Fuel</h2>
            <p className="font-mono text-sm bg-provecho-light rounded-xl px-3 py-2">distance ÷ mileage × fuel price per litre</p>
            {settings && (
              <ul className="text-sm space-y-1">
                <li>Fuel price: <strong>{rupees(settings.fuel_price_per_litre)}/litre</strong> (updated {fmtDate(settings.fuel_price_updated_at)})</li>
                <li>Mileage: two-wheeler {settings.mileage_two_wheeler} km/l, car {settings.mileage_car} km/l, van {settings.mileage_van} km/l, bicycle no fuel</li>
                <li>
                  {settings.routing_provider
                    ? `Distance is the road route from the donor to the receiver (or ${settings.road_distance_factor}× the straight-line distance if the map service is down)`
                    : `Road distance is estimated as ${settings.road_distance_factor}× the straight-line distance`}
                  {settings.round_trip ? ', counting the trip back' : ''}.
                </li>
                <li>Example: a 5 km delivery by two-wheeler is about <strong>{rupees(example)}</strong>.</li>
              </ul>
            )}
          </div>
          <div className="card p-6 space-y-2">
            <h2 className="text-xl font-bold flex items-center gap-2"><Package className="w-5 h-5 text-provecho-primary" aria-hidden="true" /> Packaging</h2>
            <p className="text-sm">The donor provides any food-grade packaging the food needs. The NGO is never charged for it.</p>
            {settings && settings.packaging_items.length > 0 && (
              <ul className="text-sm divide-y divide-provecho-border">
                {settings.packaging_items.map((p) => (
                  <li key={p.id} className="py-1.5 flex justify-between gap-3">
                    <span>{p.name}</span>
                    <span className="font-semibold">{rupees(p.unit_cost)} each</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section className="card p-6 space-y-3" aria-labelledby="who-pays">
          <h2 id="who-pays" className="text-xl font-bold flex items-center gap-2"><Scale className="w-5 h-5 text-provecho-primary" aria-hidden="true" /> Three ways to get the food</h2>
          <p className="text-sm">
            The NGO chooses one of these when it requests food. Whoever pays agrees to the estimate before a volunteer is asked.
            Nothing is ever added as a hidden or compulsory charge.
          </p>
          <p className="text-sm font-semibold">{COST_SHARING_RULE}</p>
          <ul className="grid sm:grid-cols-3 gap-3 text-sm">
            {DELIVERY_CHOICES.map((o) => (
              <li key={o.value} className="rounded-2xl border border-provecho-border p-3">
                <strong className="block">{o.label}</strong>
                <span className="text-provecho-muted">{o.hint}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-4" aria-labelledby="fund-title">
          <h2 id="fund-title" className="text-2xl font-bold flex items-center gap-2"><HandCoins className="w-6 h-6 text-provecho-primary" aria-hidden="true" /> Community delivery fund</h2>
          <p className="text-sm text-provecho-muted max-w-3xl">
            Sponsors can help pay for deliveries to receivers who can&apos;t afford them. Online contributions aren&apos;t open yet:
            the Provecho team records each contribution and payment here by hand, so the books stay public.
          </p>
          {fund && (
            <>
              <dl className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  ['Contributed', fund.contributions],
                  ['Available', fund.available],
                  ['Set aside for deliveries', fund.reserved],
                  ['Paid out', fund.paid_out],
                ].map(([label, v]) => (
                  <div key={label as string} className="card p-4">
                    <dt className="text-sm text-provecho-muted">{label}</dt>
                    <dd className="text-2xl font-extrabold">{rupees(v as number)}</dd>
                  </div>
                ))}
              </dl>
              <p className="text-sm">Deliveries supported so far: <strong>{fund.deliveries_supported}</strong></p>
              <div className="card p-5">
                <h3 className="font-bold mb-2">Recent entries</h3>
                {fund.entries.length === 0 ? (
                  <p className="text-sm text-provecho-muted">No contributions recorded yet.</p>
                ) : (
                  <ul className="divide-y divide-provecho-border text-sm">
                    {fund.entries.map((e, i) => (
                      <li key={i} className="py-2 flex flex-wrap justify-between gap-2">
                        <span>
                          {ENTRY_LABEL[e.entry_type] ?? e.entry_type}
                          {e.sponsor ? ` from ${e.sponsor}` : ''}
                        </span>
                        <span className="text-provecho-muted">
                          <strong className="text-provecho-text">{rupees(e.amount)}</strong> • {fmtDate(e.created_at)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}
          <p className="text-sm">
            Want to sponsor deliveries? <Link href="/#faq" className="font-semibold underline underline-offset-4">Contact the Provecho team</Link>.
          </p>
        </section>
      </main>
      <Footer />
    </div>
  );
}
