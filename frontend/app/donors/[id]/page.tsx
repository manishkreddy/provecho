'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { CalendarDays, HeartHandshake, Loader2, MapPin, Percent, Utensils } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { FormAlert } from '@/components/FormAlert';
import { VerifiedDonorBadge } from '@/components/DonorBadge';
import { DonorBadges } from '@/components/DonorBadges';
import { RatingSummaryCard, ReviewList } from '@/components/DonorRating';
import { apiRequest } from '@/services/api';
import { usePageSeed } from '@/components/PageSeed';
import { donorCategoryLabel, donorSubtypeLabel, sampleSizeNote } from '@/lib/donors';
import { formatQty } from '@/lib/listings';

const MONTH = new Intl.DateTimeFormat('en-IN', { month: 'short' });

export default function DonorProfilePublicPage() {
  const seed = usePageSeed();
  const { id } = useParams<{ id: string }>();
  const [p, setP] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<any>(`/donors/${id}`)
      .then(setP)
      .catch((e) =>
        setError(/not found|404/i.test(e.message || '') ? 'This donor profile is not public or does not exist.' : 'Could not load this donor.'),
      );
  }, [id]);

  const maxMeals = p ? Math.max(1, ...p.monthly.map((m: any) => m.meals)) : 1;

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 w-full max-w-4xl mx-auto px-[4%] py-10 space-y-6">
        <Link href="/donors" className="text-sm font-semibold text-provecho-primary hover:underline">
          ← All donors
        </Link>
        {error && <FormAlert tone="error">{error}</FormAlert>}
        {!p && !error && seed && (
          <header className="card p-6 sm:p-8 space-y-3">
            <h1 className="text-[clamp(2rem,4vw,2.8rem)] text-provecho-text">{seed.heading}</h1>
            {seed.summary && <p className="text-provecho-muted">{seed.summary}</p>}
          </header>
        )}
        {!p && !error && (
          <div className="flex justify-center py-16">
            <Loader2 className="w-8 h-8 animate-spin text-provecho-primary" aria-label="Loading" />
          </div>
        )}
        {p && (
          <>
            <header className="card p-6 sm:p-8 space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-[clamp(2rem,4vw,2.8rem)] text-provecho-text">{p.display_name}</h1>
                {p.is_verified && <VerifiedDonorBadge />}
              </div>
              <p className="text-provecho-muted">
                {donorSubtypeLabel(p.donor_category, p.donor_subtype) ?? donorCategoryLabel(p.donor_category)}
              </p>
              <p className="flex flex-wrap items-center gap-4 text-sm text-provecho-muted">
                <span className="flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-provecho-primary" aria-hidden="true" />
                  {p.public_area}
                  {p.city ? `, ${p.city}` : ''}
                </span>
                <span className="flex items-center gap-1.5">
                  <CalendarDays className="w-4 h-4 text-provecho-primary" aria-hidden="true" />
                  On Provecho since {new Date(p.member_since).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
                </span>
              </p>
              {p.about && <p className="pt-1">{p.about}</p>}
              <DonorBadges badges={p.badges} />
            </header>

            <section aria-label="Impact" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Stat Icon={Utensils} value={Math.round(p.meals_donated).toLocaleString('en-IN')} label="Meals shared" />
              <Stat Icon={HeartHandshake} value={String(p.completed_donations)} label="Donations that reached a receiver" />
              <Stat
                Icon={Percent}
                value={p.success_rate == null ? '–' : `${p.success_rate}%`}
                label="Donations that reached a receiver, of those finished"
              />
            </section>
            <p className="text-sm text-provecho-muted">
              {sampleSizeNote(p.completed_donations, p.min_established_donations)}. Totals count only donations a receiver
              collected.
            </p>

            <RatingSummaryCard rating={p.rating} />

            <section className="card p-6 space-y-4">
              <h2 className="text-xl font-bold">Meals shared in the last 12 months</h2>
              <div className="flex items-end gap-1.5 h-40" role="img" aria-label={p.monthly.map((m: any) => `${m.month}: ${m.meals} meals`).join(', ')}>
                {p.monthly.map((m: any) => (
                  <div key={m.month} className="flex-1 flex flex-col items-center gap-1">
                    <div
                      className="w-full rounded-t-md bg-provecho-primary/80"
                      style={{ height: `${Math.max(m.meals > 0 ? 4 : 1, (m.meals / maxMeals) * 120)}px` }}
                    />
                    <span className="text-[0.7rem] text-provecho-muted">{MONTH.format(new Date(`${m.month}-01T00:00:00`))}</span>
                  </div>
                ))}
              </div>
              {p.yearly.length > 0 && (
                <ul className="flex flex-wrap gap-3 text-sm">
                  {p.yearly.map((y: any) => (
                    <li key={y.year} className="rounded-full bg-provecho-tint px-3 py-1">
                      <strong>{y.year}</strong>: {Math.round(y.meals)} meals, {y.donations} donations
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="card p-6 space-y-3">
              <h2 className="text-xl font-bold">Recent donations</h2>
              {p.recent_donations.length === 0 ? (
                <p className="text-provecho-muted text-sm">No completed donations yet.</p>
              ) : (
                <ul className="divide-y divide-provecho-border">
                  {p.recent_donations.map((d: any, i: number) => (
                    <li key={i} className="py-3 flex flex-wrap justify-between gap-2">
                      <span>
                        <strong>{d.title}</strong> <span className="text-provecho-muted">• {d.category_name}</span>
                      </span>
                      <span className="text-sm text-provecho-muted">
                        {formatQty(d.quantity)} {d.quantity_unit}
                        {d.completed_at ? ` • ${new Date(d.completed_at).toLocaleDateString('en-IN')}` : ''}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <p className="text-xs text-provecho-muted">Receivers are never named here.</p>
            </section>

            <ReviewList profileId={p.id} />

            {p.badges?.length > 0 && (
              <section className="card p-6 space-y-3">
                <h2 className="text-xl font-bold">How these badges were earned</h2>
                <DonorBadges badges={p.badges} showRules />
              </section>
            )}
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}

function Stat({ Icon, value, label }: { Icon: React.ComponentType<{ className?: string }>; value: string; label: string }) {
  return (
    <div className="card p-5 flex items-center gap-4">
      <div className="w-12 h-12 rounded-xl bg-provecho-light text-provecho-primary flex items-center justify-center shrink-0">
        <Icon className="w-6 h-6" />
      </div>
      <div>
        <p className="text-2xl font-extrabold">{value}</p>
        <p className="text-xs text-provecho-muted font-medium">{label}</p>
      </div>
    </div>
  );
}
