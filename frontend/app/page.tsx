'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  HeartHandshake,
  Search,
  CheckCircle2,
  ShieldCheck,
  Truck,
  Sparkles,
  HelpCircle,
  Utensils,
  Users,
  Clock,
} from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { FoodCard, FoodCardProps } from '@/components/FoodCard';
import { useApp } from '@/components/AppContext';
import { apiRequest } from '@/services/api';

const DEMO_LISTINGS: FoodCardProps[] = [
  {
    id: '66666666-6666-6666-6666-666666666661',
    title: 'Vegetable Pulao & Dal Tadka (Demo)',
    availableQuantity: 50,
    quantityUnit: 'portions',
    approximateArea: 'Indiranagar 100ft Road, Bengaluru',
    distanceKm: 2.4,
    preparedAt: new Date(Date.now() - 3600_000).toISOString(),
    safeUntil: new Date(Date.now() + 3.5 * 3600_000).toISOString(),
    categoryName: 'Cooked Meals',
    donorOrgName: 'Green Leaf Kitchen (Demo)',
    estimatedValueInr: 4500,
    imageUrl: 'https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=800&q=80',
    isDemo: true,
  },
  {
    id: 'demo-2',
    title: 'Fresh Organic Bananas & Apples (Demo)',
    availableQuantity: 25,
    quantityUnit: 'kg',
    approximateArea: 'Koramangala 4th Block, Bengaluru',
    distanceKm: 1.8,
    preparedAt: new Date(Date.now() - 7200_000).toISOString(),
    safeUntil: new Date(Date.now() + 18 * 3600_000).toISOString(),
    categoryName: 'Fresh Fruits & Vegetables',
    donorOrgName: 'Fresh Harvest Market (Demo)',
    estimatedValueInr: 2200,
    imageUrl: 'https://images.unsplash.com/photo-1610832958506-aa56368176cf?auto=format&fit=crop&w=800&q=80',
    isDemo: true,
  },
  {
    id: 'demo-3',
    title: 'Whole Wheat Bread & Sandwich Loaves (Demo)',
    availableQuantity: 40,
    quantityUnit: 'packets',
    approximateArea: 'Jayanagar 3rd Block, Bengaluru',
    distanceKm: 4.1,
    preparedAt: new Date(Date.now() - 5400_000).toISOString(),
    safeUntil: new Date(Date.now() + 1.5 * 3600_000).toISOString(),
    categoryName: 'Bakery & Bread',
    donorOrgName: 'Sunrise Bakery (Demo)',
    estimatedValueInr: 1800,
    imageUrl: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=800&q=80',
    isDemo: true,
  },
];

export default function LandingPage() {
  const { t } = useApp();
  const [featuredListings, setFeaturedListings] = useState<FoodCardProps[]>(DEMO_LISTINGS);

  useEffect(() => {
    apiRequest<{ items: any[] }>('/listings/nearby?limit=3')
      .then((res) => {
        if (res.items && res.items.length > 0) {
          setFeaturedListings(
            res.items.map((item) => ({
              id: item.id,
              title: item.title,
              availableQuantity: Number(item.available_quantity),
              quantityUnit: item.quantity_unit,
              approximateArea: `${item.approximate_area}, ${item.city}`,
              distanceKm: item.distance_km ? Number(item.distance_km) : null,
              preparedAt: item.prepared_at,
              safeUntil: item.safe_until,
              categoryName: item.category_name,
              donorOrgName: item.donor_org_name,
              imageUrl: item.image_urls?.[0],
              isDemo: item.is_demo,
            })),
          );
        }
      })
      .catch(() => {
        // Keep clearly labelled DEMO_LISTINGS when backend is offline
      });
  }, []);

  return (
    <div className="flex flex-col min-h-screen">
      {/* HERO SECTION (Inspired by Reference Image 1) */}
      <section className="bg-gradient-to-b from-provecho-primary to-provecho-primaryDark text-white pb-24">
        <Navbar variant="hero" />

        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-12 text-center">
          <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/10 border border-white/20 text-emerald-100 text-xs sm:text-sm font-medium mb-6">
            <Sparkles className="w-4 h-4 text-provecho-lime" aria-hidden="true" />
            <span>{t.brandTagline}</span>
          </span>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-tight">
            {t.heroTitle.split('Second Chance')[0]}
            {t.heroTitle.includes('Second Chance') ? (
              <span className="text-provecho-lime">Second Chance.</span>
            ) : null}
          </h1>

          <p className="mt-5 text-lg sm:text-xl text-emerald-100 max-w-2xl mx-auto leading-relaxed">
            {t.heroSubtitle}
          </p>

          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              href="/donate"
              className="touch-target w-full sm:w-auto px-8 py-4 rounded-full bg-provecho-lime text-provecho-primaryDark font-bold text-base flex items-center justify-center gap-2 shadow-lg hover:brightness-95 transition"
            >
              <HeartHandshake className="w-5 h-5" aria-hidden="true" />
              <span>{t.heroCtaDonate}</span>
            </Link>
            <Link
              href="/dashboard/receiver"
              className="touch-target w-full sm:w-auto px-8 py-4 rounded-full bg-white text-provecho-primaryDark font-bold text-base flex items-center justify-center gap-2 shadow-lg hover:bg-emerald-50 transition"
            >
              <Search className="w-5 h-5" aria-hidden="true" />
              <span>{t.heroCtaFind}</span>
            </Link>
          </div>
        </div>

        {/* Overlapping Dashboard Preview Card (Directly inspired by Reference Image 1) */}
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 -mb-44 relative z-10">
          <div className="bg-white text-provecho-text rounded-3xl shadow-2xl border border-emerald-100 p-5 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-provecho-text">Community Impact Preview</h2>
                  <p className="text-xs text-provecho-muted">
                    Demonstration preview — live stats appear as verified donations complete
                  </p>
                </div>
                <span className="px-3 py-1 rounded-full bg-provecho-light text-provecho-primary text-xs font-semibold">
                  {t.demoBadge}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-provecho-light/70 rounded-2xl p-4 border border-emerald-100">
                  <p className="text-3xl font-extrabold text-provecho-primary">26</p>
                  <p className="text-xs font-medium text-provecho-muted mt-1">Demo Donations Listed</p>
                </div>
                <div className="bg-provecho-light/70 rounded-2xl p-4 border border-emerald-100">
                  <p className="text-3xl font-extrabold text-provecho-primary">₹1,42,500</p>
                  <p className="text-xs font-medium text-provecho-muted mt-1">Demo Food Value Saved</p>
                </div>
                <div className="bg-provecho-light/70 rounded-2xl p-4 border border-emerald-100">
                  <p className="text-3xl font-extrabold text-provecho-primary">18</p>
                  <p className="text-xs font-medium text-provecho-muted mt-1">Verified Shelters (Demo)</p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-emerald-100 text-xs uppercase text-provecho-muted">
                      <th className="py-2 pr-4">Food Item</th>
                      <th className="py-2 pr-4">Food Receiver</th>
                      <th className="py-2 pr-4">Quantity</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-emerald-50">
                    <tr>
                      <td className="py-3 pr-4 font-medium">Vegetable Pulao (Demo)</td>
                      <td className="py-3 pr-4 text-provecho-muted">Harbor Haven Shelter</td>
                      <td className="py-3 pr-4">50 portions</td>
                      <td className="py-3">
                        <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                          Available
                        </span>
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 font-medium">Fresh Produce Box (Demo)</td>
                      <td className="py-3 pr-4 text-provecho-muted">Asha Community Kitchen</td>
                      <td className="py-3 pr-4">25 kg</td>
                      <td className="py-3">
                        <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">
                          Picked Up
                        </span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <aside className="lg:col-span-4 bg-provecho-bg rounded-2xl p-5 border border-emerald-100 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <span className="inline-block px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-semibold">
                  Urgent Help Needed (Demo)
                </span>
                <h3 className="font-bold text-base text-provecho-text">Harbor Haven Shelter</h3>
                <p className="text-sm text-provecho-muted">
                  Verified shelter serving 80 evening meals daily in Koramangala.
                </p>
              </div>
              <Link
                href="/donate"
                className="touch-target w-full py-3 px-4 rounded-xl bg-provecho-secondary text-white font-semibold text-sm text-center hover:bg-provecho-primary transition"
              >
                Donate to Nearby Shelters
              </Link>
            </aside>
          </div>
        </div>
      </section>

      <main id="main-content" className="flex-1 pt-36">
        {/* HOW IT WORKS */}
        <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-3xl font-extrabold text-provecho-text">
              Simple for Everyone. Built for Trust.
            </h2>
            <p className="mt-3 text-provecho-muted text-base">
              No complicated forms or technical jargon. Share surplus food or find meals in three easy steps.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white rounded-2xl p-7 border border-emerald-100 shadow-sm space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-provecho-light text-provecho-primary flex items-center justify-center">
                <Utensils className="w-6 h-6" aria-hidden="true" />
              </div>
              <h3 className="text-xl font-bold">{t.step1Title}</h3>
              <p className="text-provecho-muted leading-relaxed">{t.step1Desc}</p>
            </div>

            <div className="bg-white rounded-2xl p-7 border border-emerald-100 shadow-sm space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-provecho-light text-provecho-primary flex items-center justify-center">
                <Users className="w-6 h-6" aria-hidden="true" />
              </div>
              <h3 className="text-xl font-bold">{t.step2Title}</h3>
              <p className="text-provecho-muted leading-relaxed">{t.step2Desc}</p>
            </div>

            <div className="bg-white rounded-2xl p-7 border border-emerald-100 shadow-sm space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-provecho-light text-provecho-primary flex items-center justify-center">
                <Truck className="w-6 h-6" aria-hidden="true" />
              </div>
              <h3 className="text-xl font-bold">{t.step3Title}</h3>
              <p className="text-provecho-muted leading-relaxed">{t.step3Desc}</p>
            </div>
          </div>
        </section>

        {/* FEATURED FOOD DONATIONS */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="text-3xl font-extrabold text-provecho-text">Available Food Near You</h2>
              <p className="mt-1 text-provecho-muted">
                Browse fresh surplus food. Exact pickup addresses stay private until your request is approved.
              </p>
            </div>
            <Link
              href="/dashboard/receiver"
              className="touch-target px-5 py-2.5 rounded-xl border border-provecho-primary text-provecho-primary font-semibold text-sm hover:bg-provecho-light transition flex items-center gap-2"
            >
              <Search className="w-4 h-4" aria-hidden="true" />
              <span>View All Listings</span>
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {featuredListings.map((item) => (
              <FoodCard key={item.id} {...item} />
            ))}
          </div>
        </section>

        {/* TRUST & VERIFICATION */}
        <section id="trust" className="bg-provecho-light/60 border-y border-emerald-100 py-16 mt-8">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-2 gap-10 items-center">
            <div className="space-y-4">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white text-provecho-primary text-xs font-bold border border-emerald-200">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                <span>Verified & Safe Redistribution</span>
              </span>
              <h2 className="text-3xl font-extrabold text-provecho-text">
                Safety, Privacy, and Accountability at Every Step
              </h2>
              <p className="text-provecho-muted leading-relaxed">
                Every food receiver organization is verified before claiming food. Donors record preparation time, safe-to-eat deadlines, storage conditions, and allergens clearly.
              </p>
              <ul className="space-y-2.5 text-sm text-provecho-text">
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-provecho-primary shrink-0" aria-hidden="true" />
                  <span>Exact donor addresses are hidden until a claim is confirmed.</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-provecho-primary shrink-0" aria-hidden="true" />
                  <span>Atomic inventory locks prevent two receivers from claiming the same portions.</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Clock className="w-5 h-5 text-provecho-primary shrink-0" aria-hidden="true" />
                  <span>Automatic expiry checks ensure outdated food is never recommended.</span>
                </li>
              </ul>
            </div>

            <div className="bg-white rounded-3xl p-8 border border-emerald-100 shadow-sm space-y-5">
              <h3 className="text-xl font-bold text-provecho-text">Choose Your Role to Get Started</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Link
                  href="/dashboard/donor"
                  className="touch-target p-4 rounded-2xl border border-emerald-200 hover:border-provecho-primary hover:bg-provecho-light/40 transition"
                >
                  <p className="font-bold text-provecho-primary">I Have Food to Donate</p>
                  <p className="text-xs text-provecho-muted mt-1">Restaurants, events, individuals</p>
                </Link>
                <Link
                  href="/dashboard/receiver"
                  className="touch-target p-4 rounded-2xl border border-emerald-200 hover:border-provecho-primary hover:bg-provecho-light/40 transition"
                >
                  <p className="font-bold text-provecho-primary">I Represent a Shelter / NGO</p>
                  <p className="text-xs text-provecho-muted mt-1">Orphanages, kitchens, charities</p>
                </Link>
                <Link
                  href="/dashboard/volunteer"
                  className="touch-target p-4 rounded-2xl border border-emerald-200 hover:border-provecho-primary hover:bg-provecho-light/40 transition"
                >
                  <p className="font-bold text-provecho-primary">I Want to Volunteer</p>
                  <p className="text-xs text-provecho-muted mt-1">Help pick up and deliver meals</p>
                </Link>
                <Link
                  href="/dashboard/admin"
                  className="touch-target p-4 rounded-2xl border border-emerald-200 hover:border-provecho-primary hover:bg-provecho-light/40 transition"
                >
                  <p className="font-bold text-provecho-primary">Platform Administration</p>
                  <p className="text-xs text-provecho-muted mt-1">Verify NGOs & monitor safety</p>
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="flex items-center gap-2.5 mb-8">
            <HelpCircle className="w-6 h-6 text-provecho-primary" aria-hidden="true" />
            <h2 className="text-2xl font-extrabold text-provecho-text">Frequently Asked Questions</h2>
          </div>
          <div className="space-y-4">
            {[
              {
                q: 'Who can donate food on Provecho?',
                a: 'Individuals, restaurants, hotels, caterers, wedding organizers, and college or corporate cafeterias can donate safe surplus food.',
              },
              {
                q: 'How does organization verification work for Food Receivers?',
                a: 'NGOs, shelters, orphanages, and community kitchens upload registration details during onboarding. Platform administrators verify them before they can claim food.',
              },
              {
                q: 'Do I need a volunteer for every pickup?',
                a: 'No. Verified receivers with transport can collect directly from the donor, or request a nearby volunteer.',
              },
            ].map((faq) => (
              <details
                key={faq.q}
                className="bg-white rounded-2xl border border-emerald-100 p-5 group"
              >
                <summary className="font-bold text-provecho-text cursor-pointer list-none flex items-center justify-between gap-4">
                  <span>{faq.q}</span>
                  <span className="text-provecho-primary font-bold text-lg group-open:rotate-45 transition">+</span>
                </summary>
                <p className="mt-3 text-sm text-provecho-muted leading-relaxed">{faq.a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
