'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Clock,
  MapPin,
  Package,
  ShieldCheck,
  Thermometer,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  LogIn,
  Info,
  Leaf,
} from 'lucide-react';
import { FormAlert } from '@/components/FormAlert';
import { CopyButton } from '@/components/CopyButton';
import { SkeletonBlock } from '@/components/Skeletons';
import { useApp } from '@/components/AppContext';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { usePageSeed } from '@/components/PageSeed';
import { apiRequest, isSignInRequired, loginHref } from '@/services/api';
import { supabase } from '@/services/supabase';
import { DELIVERY_CHOICES, DeliveryChoice } from '@/lib/logistics';
import { rupees } from '@/lib/costs';
import { ReportSafetyIssue } from '@/components/ReportSafetyIssue';
import { TwoStepCode } from '@/components/TwoStepCode';
import { DIET_TYPES, FOOD_FORMS, FRESHNESS, PACKING_STYLES, donorCategoryLabel, labelFor } from '@/lib/donors';
import { allergenLabel, demoListingDetail, formatQty } from '@/lib/listings';

/** Indian date order and a 12-hour clock without seconds, e.g. 16 Dec 2026, 6:13 am. */
const WHEN: Intl.DateTimeFormatOptions = { dateStyle: 'medium', timeStyle: 'short' };
const DAY: Intl.DateTimeFormatOptions = { dateStyle: 'medium' };

const PACKAGING_LABEL: Record<string, string> = {
  sealed_food_grade: 'Sealed food-grade containers',
  covered_container: 'Covered containers',
  original_retail_pack: 'Original shop packaging',
  open_bulk: 'Open vessels (bring containers)',
};

/** Why a listing can't be requested, in plain words (null if it can). */
function unavailableReason(l: any): string | null {
  if (l.is_demo && l.is_claimable === undefined) return null;
  if (l.status === 'suspended') return null; // has its own alert
  if (l.is_claimable === false || l.is_claimable === undefined) {
    if (['completed', 'claimed'].includes(l.status)) return 'All of this food has already been requested.';
    if (new Date(l.safe_until).getTime() <= Date.now()) return 'This food has passed its safe-to-eat time, so it can no longer be requested.';
    if (l.pickup_window_end && new Date(l.pickup_window_end).getTime() <= Date.now()) return 'The pickup time for this food has ended.';
    if (Number(l.available_quantity) <= 0) return 'All of this food has already been requested.';
    if (l.is_claimable === false) return 'This donation is no longer available.';
  }
  return null;
}

export default function FoodDetailsPage() {
  const params = useParams<{ id: string }>();
  const seed = usePageSeed();
  const [listing, setListing] = useState<any>(null);
  const [requestedQty, setRequestedQty] = useState(10);
  const [deliveryChoice, setDeliveryChoice] = useState<DeliveryChoice>('self_pickup');
  const chosen = DELIVERY_CHOICES.find((c) => c.value === deliveryChoice)!;
  // Volunteer delivery: the fuel the NGO would pay, shown before it confirms.
  const [fuelEstimate, setFuelEstimate] = useState<
    { route_km: number; fuel_cost: number; fuel_price_per_litre: number; round_trip: boolean } | 'loading' | { error: string } | null
  >(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const { t } = useApp();
  // Dashboards link here with ?report=1 to open the safety report form straight away.
  const [openReport, setOpenReport] = useState(false);
  useEffect(() => {
    setOpenReport(new URLSearchParams(window.location.search).get('report') === '1');
  }, []);

  const [notFound, setNotFound] = useState(false);
  const router = useRouter();
  // null while checking; false shows "Sign in to request" instead of sending a request the API would refuse.
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  useEffect(() => {
    if (!supabase) {
      setSignedIn(false);
      return;
    }
    let alive = true;
    supabase.auth.getSession().then(({ data }) => alive && setSignedIn(Boolean(data.session)));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => alive && setSignedIn(Boolean(session)));
    return () => {
      alive = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    // Sample cards (ids "demo-N") live only in the browser, so show that card's own details.
    const demo = demoListingDetail(params.id);
    if (demo) {
      setListing(demo);
      setRequestedQty(Math.min(10, Number(demo.available_quantity || 1)));
      return;
    }
    apiRequest(`/listings/${params.id}`)
      .then((data) => {
        setListing(data);
        setRequestedQty(Math.min(10, Number(data.available_quantity || 1)));
      })
      .catch(() => setNotFound(true));
  }, [params.id]);

  // Who is signed in, so a donor, volunteer or admin account (or a receiver whose
  // organisation isn't verified yet) gets a plain explanation instead of the
  // server's "You do not have permission" error.
  const [viewer, setViewer] = useState<{
    role?: string;
    needsOnboarding: boolean;
    orgStatus?: string | null;
    mfa?: { required: boolean; satisfied: boolean; enrolled: boolean } | null;
  } | null>(null);
  const [viewerReload, setViewerReload] = useState(0);
  useEffect(() => {
    if (!signedIn) {
      setViewer(null);
      return;
    }
    let alive = true;
    apiRequest<{
      needsOnboarding: boolean;
      user?: { role: string };
      organization?: { verification_status: string } | null;
      mfa?: { required: boolean; satisfied: boolean; enrolled: boolean } | null;
    }>('/auth/me')
      .then((me) => {
        if (!alive) return;
        setViewer({
          role: me.user?.role,
          needsOnboarding: me.needsOnboarding,
          orgStatus: me.organization ? me.organization.verification_status : null,
          mfa: me.mfa ?? null,
        });
      })
      .catch(() => alive && setViewer(null));
    return () => {
      alive = false;
    };
  }, [signedIn, viewerReload]);
  const blockReason = (() => {
    if (!viewer || listing?.is_demo) return null;
    if (viewer.needsOnboarding) return 'setup' as const;
    // Admins can request food too, through their own verified organisation.
    const actsAsReceiver = viewer.role === 'receiver' || viewer.role === 'admin';
    if (viewer.role && !actsAsReceiver) return 'role' as const;
    if (actsAsReceiver && !viewer.orgStatus) return 'no_org' as const;
    if (actsAsReceiver && viewer.orgStatus !== 'verified') return 'unverified' as const;
    // Admin accounts with two-step sign-in must enter their authenticator code first, as for admin tools.
    if (viewer.role === 'admin' && viewer.mfa?.required && !viewer.mfa.satisfied) return 'mfa' as const;
    return null;
  })();
  const canRequest = !!viewer && !blockReason && !listing?.is_demo;
  useEffect(() => {
    if (deliveryChoice !== 'volunteer_delivery' || !canRequest || !params.id) {
      setFuelEstimate(null);
      return;
    }
    let alive = true;
    setFuelEstimate('loading');
    apiRequest<{ route_km: number; fuel_cost: number; fuel_price_per_litre: number; round_trip: boolean }>(`/costs/estimate/${params.id}`)
      .then((e) => alive && setFuelEstimate(e))
      .catch((err: any) => alive && setFuelEstimate({ error: err?.message || "We couldn't work out the fuel estimate right now." }));
    return () => {
      alive = false;
    };
  }, [deliveryChoice, canRequest, params.id]);
  const ROLE_NAME: Record<string, string> = { donor: 'a donor', volunteer: 'a volunteer' };

  const handleRequestFood = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    // Sample listings exist only in the browser: never send them to the API.
    if (listing?.is_demo) return;
    if (!signedIn) {
      router.push(loginHref());
      return;
    }
    const max = Number(listing?.available_quantity) || 1;
    if (!Number.isFinite(requestedQty) || requestedQty < 1 || requestedQty > max) {
      setErrorMsg(`Choose a quantity between 1 and ${max}.`);
      document.getElementById('reqQty')?.focus();
      return;
    }
    setSubmitting(true);
    try {
      const idempotencyKey = `claim-${params.id}-${Date.now()}`;
      await apiRequest('/claims', {
        method: 'POST',
        body: JSON.stringify({
          listingId: params.id,
          requestedQuantity: requestedQty,
          idempotencyKey,
          deliveryMode: chosen.mode,
          ...(chosen.arrangement ? { costArrangement: chosen.arrangement } : {}),
        }),
      });
      setStatusMsg('Request submitted! You can track approval and pickup status in your Receiver Dashboard.');
    } catch (err: any) {
      if (isSignInRequired(err)) {
        setSignedIn(false);
        setErrorMsg('Your sign-in has expired. Please sign in again to request this food.');
      } else {
        setErrorMsg(err.message || 'Sign in as a Verified Food Receiver to request food.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!listing && notFound) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <main id="main-content" className="flex-1 max-w-4xl w-full mx-auto px-4 py-8 space-y-6">
          <FormAlert tone="info" title="Food not found">
            This donation may have been removed, or the link is wrong.{' '}
            <Link href="/find-food" className="underline font-semibold">See available food</Link>
          </FormAlert>
        </main>
        <Footer />
      </div>
    );
  }

  if (!listing) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <main id="main-content" className="flex-1 max-w-4xl w-full mx-auto px-4 py-8 space-y-6" aria-busy="true">
          <p className="sr-only" role="status">Loading food details…</p>
          {seed ? (
            <header className="space-y-2">
              <h1 className="text-2xl sm:text-3xl font-semibold text-provecho-text">{seed.heading}</h1>
              {seed.summary && <p className="text-provecho-muted max-w-[65ch]">{seed.summary}</p>}
            </header>
          ) : (
            <SkeletonBlock className="h-10 w-48 rounded-full" />
          )}
          <div className="card overflow-hidden grid grid-cols-1 md:grid-cols-2">
            <SkeletonBlock className="min-h-72 !rounded-none" />
            <div className="p-6 sm:p-8 space-y-4">
              <SkeletonBlock className="h-7 w-32 rounded-full" />
              <SkeletonBlock className="h-9 w-3/4" />
              <SkeletonBlock className="h-4 w-full rounded-full" />
              <SkeletonBlock className="h-4 w-5/6 rounded-full" />
              <SkeletonBlock className="h-24 w-full" />
              <SkeletonBlock className="h-12 w-full rounded-full" />
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  // Set only for fruit (see the donate form).
  const freshness = FRESHNESS.find((f) => f.value === listing.freshness) ?? null;
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 max-w-4xl w-full mx-auto px-4 py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/find-food"
            className="inline-flex items-center gap-2 text-sm font-semibold text-provecho-primary hover:underline touch-target"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Available Food</span>
          </Link>
          <CopyButton text={() => window.location.href} label={t.copyLink} className="no-print" />
        </div>

        <div className="bg-white rounded-3xl border border-emerald-100 shadow-sm overflow-hidden grid grid-cols-1 md:grid-cols-2">
          <div className="bg-provecho-light min-h-72">
            <img
              src={
                listing.image_urls?.[0] ||
                'https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=900&q=80'
              }
              alt={listing.title}
              className="w-full h-full object-cover"
            />
          </div>

          <div className="p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-3 py-1 rounded-full bg-provecho-light text-provecho-primary text-xs font-bold">
                  {listing.category_name}
                </span>
                {(listing.donor_verified || listing.donor_verification_status === 'verified') && (
                  <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-semibold flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Verified Donor</span>
                  </span>
                )}
              </div>

              <h1 className="text-2xl sm:text-3xl font-semibold text-provecho-text">{listing.title}</h1>
              {(listing.donor_org_name || listing.donor_category) && (
                <p className="text-sm">
                  Shared by{' '}
                  {listing.donor_profile_id ? (
                    <Link href={`/donors/${listing.donor_profile_id}`} className="font-semibold text-provecho-primary underline underline-offset-2">
                      {listing.donor_org_name}
                    </Link>
                  ) : (
                    <strong>{listing.donor_org_name || `a ${donorCategoryLabel(listing.donor_category).toLowerCase()}`}</strong>
                  )}
                  {listing.donor_org_name && listing.donor_category ? (
                    <span className="text-provecho-muted"> • {donorCategoryLabel(listing.donor_category)}</span>
                  ) : null}
                  {listing.donor_review_count > 0 && listing.donor_rating != null && (
                    <span className="text-provecho-muted">
                      {' '}• ★ {Number(listing.donor_rating).toFixed(1)} from {listing.donor_review_count} review
                      {listing.donor_review_count === 1 ? '' : 's'}
                    </span>
                  )}
                </p>
              )}
              <p className="text-sm text-provecho-muted leading-relaxed">{listing.description}</p>

              <dl className="grid grid-cols-1 gap-3 pt-2 text-sm">
                <div className="flex items-center gap-2.5">
                  <Package className="w-5 h-5 text-provecho-primary" aria-hidden="true" />
                  <dd>
                    <strong>{formatQty(listing.available_quantity)} {listing.quantity_unit}</strong> available
                    {listing.servings_estimate ? ` (feeds about ${listing.servings_estimate})` : ''}
                  </dd>
                </div>
                {/* Fruit is judged by freshness; other food by when it was prepared. */}
                {freshness && (
                  <div className="flex items-center gap-2.5">
                    <Leaf className="w-5 h-5 text-provecho-primary" aria-hidden="true" />
                    <dd>
                      Freshness: <strong>{freshness.label}</strong> <span className="text-provecho-muted">({freshness.hint})</span>
                    </dd>
                  </div>
                )}
                {listing.prepared_at && (
                  <div className="flex items-center gap-2.5">
                    <Clock className="w-5 h-5 text-provecho-primary" aria-hidden="true" />
                    <dd>
                      {freshness ? 'Picked or bought' : 'Prepared'}: <strong>{new Date(listing.prepared_at).toLocaleString('en-IN', freshness ? DAY : WHEN)}</strong>
                    </dd>
                  </div>
                )}
                <div className="flex items-center gap-2.5">
                  <Clock className="w-5 h-5 text-provecho-accent" aria-hidden="true" />
                  <dd>{freshness ? 'Good until' : 'Safe to eat until'}: <strong>{new Date(listing.safe_until).toLocaleString('en-IN', WHEN)}</strong></dd>
                </div>
                {(listing.pickup_window_start || listing.pickup_window_end) && (
                  <div className="flex items-center gap-2.5">
                    <Clock className="w-5 h-5 text-provecho-primary" aria-hidden="true" />
                    <dd>
                      Pickup:{' '}
                      <strong>
                        {listing.pickup_window_start ? `from ${new Date(listing.pickup_window_start).toLocaleString('en-IN', WHEN)} ` : ''}
                        {listing.pickup_window_end ? `until ${new Date(listing.pickup_window_end).toLocaleString('en-IN', WHEN)}` : ''}
                      </strong>
                    </dd>
                  </div>
                )}
                <div className="flex items-center gap-2.5">
                  <MapPin className="w-5 h-5 text-provecho-primary" aria-hidden="true" />
                  <dd>Approximate location: <strong>{listing.approximate_area}</strong> (Exact address unlocked after approval)</dd>
                </div>
              </dl>

              {/* Food Safety Box */}
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-1.5 text-xs text-amber-950">
                <p className="font-bold flex items-center gap-1.5 text-sm">
                  <Thermometer className="w-4 h-4 text-amber-700" aria-hidden="true" />
                  <span>Food Safety & Allergens</span>
                </p>
                {(listing.diet_type || listing.food_form) && (
                  <p>
                    {labelFor(DIET_TYPES, listing.diet_type) && <strong>{labelFor(DIET_TYPES, listing.diet_type)}</strong>}
                    {listing.diet_type && listing.food_form ? ' • ' : ''}
                    {labelFor(FOOD_FORMS, listing.food_form)}
                  </p>
                )}
                <p>Storage: <strong className="capitalize">{String(listing.storage_method || 'standard').replace('_', ' ')}</strong></p>
                {(listing.packaging_condition || listing.packing_style) && (
                  <p>
                    Packaging: <strong>{PACKAGING_LABEL[listing.packaging_condition] ?? listing.packaging_condition}</strong>
                    {listing.packing_style ? ` • ${labelFor(PACKING_STYLES, listing.packing_style)}` : ''}
                  </p>
                )}
                <p>
                  <AlertTriangle className="w-3.5 h-3.5 inline mr-1 text-amber-700" aria-hidden="true" />
                  Allergens:{' '}
                  <strong>
                    {listing.allergens?.length
                      ? listing.allergens.map((a: string) => allergenLabel(a).replace(/^Contains /, '')).join(', ')
                      : 'None declared by the donor'}
                  </strong>
                </p>
                <p>Ask the donor if you need to be sure about an allergy: Provecho can&apos;t check this.</p>
              </div>
              {!listing.is_demo && (
                <ReportSafetyIssue
                  key={openReport ? 'open' : 'closed'}
                  listingId={listing.id}
                  listingTitle={listing.title}
                  defaultOpen={openReport}
                />
              )}
            </div>

            <div className="space-y-3 pt-4 border-t border-emerald-100">
              {statusMsg && (
                <FormAlert tone="success" title="Request sent">
                  {statusMsg}{' '}
                  <Link href="/dashboard/receiver" className="font-semibold underline underline-offset-4">
                    Open Receiver Dashboard
                  </Link>
                </FormAlert>
              )}
              {errorMsg && (
                <FormAlert tone="error">
                  {errorMsg}
                  {signedIn === false && !listing.is_demo && (
                    <>
                      {' '}
                      <Link href={loginHref()} className="font-semibold underline underline-offset-4">Sign in</Link>
                    </>
                  )}
                  {/register your receiver organisation|not verified yet/i.test(errorMsg) && (
                    <>
                      {' '}
                      <Link href="/dashboard/receiver/organisation" className="font-semibold underline underline-offset-4">
                        {/register/i.test(errorMsg) ? 'Register your organisation' : 'Check your organisation status'}
                      </Link>
                    </>
                  )}
                </FormAlert>
              )}

              {listing.status === 'suspended' && (
                <FormAlert tone="error" title="Paused for a food safety check">
                  This food can&apos;t be requested or collected while a safety report is reviewed. Please don&apos;t eat
                  or hand out any of it.
                </FormAlert>
              )}

              {unavailableReason(listing) && (
                <FormAlert tone="info" title="No longer available">
                  {unavailableReason(listing)}{' '}
                  <Link href="/find-food" className="font-semibold underline underline-offset-4">Find other food nearby</Link>
                </FormAlert>
              )}

              {blockReason === 'mfa' && !statusMsg && listing.status !== 'suspended' && !unavailableReason(listing) && (
                <TwoStepCode enrolled={Boolean(viewer?.mfa?.enrolled)} onDone={() => setViewerReload((n) => n + 1)} />
              )}
              {blockReason && blockReason !== 'mfa' && !statusMsg && listing.status !== 'suspended' && !unavailableReason(listing) && (
                <FormAlert tone="info" title={blockReason === 'role' ? 'Only food receivers can request food' : blockReason === 'setup' ? 'Finish setting up your account' : blockReason === 'no_org' ? 'Register your organisation first' : 'Your organisation is waiting for verification'}>
                  {blockReason === 'role' && (
                    <>
                      You&apos;re signed in with {ROLE_NAME[viewer?.role || ''] || `a ${viewer?.role}`} account. Food is requested by
                      verified receiver organisations (NGOs, shelters, community kitchens). To request food, sign out and sign in
                      with a receiver account.
                    </>
                  )}
                  {blockReason === 'setup' && (
                    <>
                      Choose your role to start using Provecho.{' '}
                      <Link href={loginHref()} className="font-semibold underline underline-offset-4">Finish setup</Link>
                    </>
                  )}
                  {blockReason === 'no_org' && (
                    <>
                      Tell us about your NGO, shelter or kitchen so our team can verify it. Then you can request food.{' '}
                      <Link href="/dashboard/receiver/organisation" className="font-semibold underline underline-offset-4">Register your organisation</Link>
                    </>
                  )}
                  {blockReason === 'unverified' && (
                    <>
                      The Provecho team checks every organisation before it can request food. You&apos;ll be notified once it&apos;s
                      verified.{' '}
                      <Link href="/dashboard/receiver/organisation" className="font-semibold underline underline-offset-4">Check your organisation status</Link>
                    </>
                  )}
                </FormAlert>
              )}
              {!statusMsg && !blockReason && listing.status !== 'suspended' && !unavailableReason(listing) && (
              <fieldset className="space-y-2">
                <legend className="text-sm font-semibold mb-1">How will the food reach you?</legend>
                <div className="grid gap-2">
                  {DELIVERY_CHOICES.map((o) => (
                    <label
                      key={o.value}
                      className={`flex items-start gap-3 rounded-2xl border p-3 cursor-pointer touch-target ${
                        deliveryChoice === o.value ? 'border-provecho-primary bg-provecho-light' : 'border-provecho-border'
                      }`}
                    >
                      <input
                        type="radio"
                        name="deliveryChoice"
                        value={o.value}
                        checked={deliveryChoice === o.value}
                        onChange={() => setDeliveryChoice(o.value)}
                        className="mt-1 accent-[rgb(var(--pv-primary))]"
                      />
                      <span>
                        <span className="block text-sm font-semibold">{o.label}</span>
                        <span className="block text-xs text-provecho-muted">{o.hint}</span>
                      </span>
                    </label>
                  ))}
                </div>
                {deliveryChoice === 'volunteer_delivery' && (
                  <div className="rounded-2xl border border-provecho-border p-3 text-sm space-y-1" aria-live="polite">
                    {!canRequest ? (
                      <p className="text-provecho-muted">Sign in as a verified food receiver to see the estimated fuel charge before you confirm.</p>
                    ) : fuelEstimate === 'loading' || fuelEstimate === null ? (
                      <p className="flex items-center gap-2 text-provecho-muted">
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> Working out the fuel estimate…
                      </p>
                    ) : 'error' in fuelEstimate ? (
                      <p className="text-provecho-muted">
                        {fuelEstimate.error} You&apos;ll see the amount and agree to it after the donor accepts, before a volunteer is asked.
                      </p>
                    ) : (
                      <>
                        <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-0.5">
                          <dt>Food</dt>
                          <dd className="text-right">₹0</dd>
                          <dt>Provecho fee</dt>
                          <dd className="text-right">₹0</dd>
                          <dt className="font-semibold">
                            Estimated fuel charge (about {fuelEstimate.route_km} km{fuelEstimate.round_trip ? ' there and back' : ''} by
                            two-wheeler at {rupees(fuelEstimate.fuel_price_per_litre)}/litre)
                          </dt>
                          <dd className="text-right font-bold">{rupees(fuelEstimate.fuel_cost)}</dd>
                        </dl>
                        <p className="text-xs text-provecho-muted">
                          This is all your organisation pays, settled directly with the volunteer. After the donor accepts you confirm
                          this amount once more, and you&apos;ll see a new figure first if the fuel price changes.
                        </p>
                      </>
                    )}
                  </div>
                )}
              </fieldset>
              )}
              {!statusMsg && !blockReason && listing.status !== 'suspended' && !unavailableReason(listing) && (
              <div className="flex flex-wrap items-center gap-3">
                <label htmlFor="reqQty" className="text-sm font-semibold whitespace-nowrap">
                  Quantity ({listing.quantity_unit}):
                </label>
                <input
                  id="reqQty"
                  type="number"
                  min={1}
                  max={Number(listing.available_quantity)}
                  value={requestedQty}
                  onChange={(e) => {
                    setRequestedQty(Number(e.target.value));
                    if (errorMsg) setErrorMsg(null);
                  }}
                  aria-invalid={errorMsg?.startsWith('Choose a quantity') ? true : undefined}
                  className="field touch-target !w-24 !px-3 !py-2 font-bold text-center"
                />
                {listing.is_demo ? (
                  <button
                    type="button"
                    disabled
                    aria-describedby="demo-note"
                    className="btn-primary flex-1 whitespace-nowrap !px-5 opacity-60 cursor-not-allowed"
                  >
                    <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                    Request This Food
                  </button>
                ) : signedIn === false ? (
                  <Link href={loginHref()} className="btn-primary flex-1 whitespace-nowrap !px-5">
                    <LogIn className="w-5 h-5 shrink-0" aria-hidden="true" />
                    Sign in to request this food
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={handleRequestFood}
                    disabled={submitting || signedIn === null}
                    className="btn-primary flex-1 whitespace-nowrap !px-5"
                  >
                    {submitting ? <Loader2 className="w-5 h-5 shrink-0 animate-spin" aria-hidden="true" /> : <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />}
                    {submitting ? 'Sending request…' : 'Request This Food'}
                  </button>
                )}
              </div>
              )}
              {listing.is_demo && !statusMsg && (
                <p id="demo-note" className="flex items-start gap-2 rounded-2xl bg-provecho-light p-3 text-sm">
                  <Info className="w-4 h-4 mt-0.5 shrink-0 text-provecho-primary" aria-hidden="true" />
                  <span>
                    This is demo data to show how Provecho works, so it can&apos;t be requested.{' '}
                    <Link href="/find-food" className="font-semibold underline underline-offset-4">Browse other food</Link>
                  </span>
                </p>
              )}
              {!listing.is_demo && signedIn === false && !statusMsg && listing.status !== 'suspended' && !unavailableReason(listing) && (
                <p className="text-xs text-provecho-muted">
                  Requests come from verified food receivers (NGOs, shelters, community kitchens). Sign in with an email code to continue.
                </p>
              )}
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
