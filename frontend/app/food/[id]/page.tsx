'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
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
} from 'lucide-react';
import { FormAlert } from '@/components/FormAlert';
import { CopyButton } from '@/components/CopyButton';
import { SkeletonBlock } from '@/components/Skeletons';
import { useApp } from '@/components/AppContext';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { apiRequest } from '@/services/api';
import { ReportSafetyIssue } from '@/components/ReportSafetyIssue';

export default function FoodDetailsPage() {
  const params = useParams<{ id: string }>();
  const [listing, setListing] = useState<any>(null);
  const [requestedQty, setRequestedQty] = useState(10);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const { t } = useApp();
  // Dashboards link here with ?report=1 to open the safety report form straight away.
  const [openReport, setOpenReport] = useState(false);
  useEffect(() => {
    setOpenReport(new URLSearchParams(window.location.search).get('report') === '1');
  }, []);

  useEffect(() => {
    apiRequest(`/listings/${params.id}`)
      .then((data) => {
        setListing(data);
        setRequestedQty(Math.min(10, Number(data.available_quantity || 1)));
      })
      .catch(() => {
        // Fallback demo preview when viewing demo item offline
        setListing({
          id: params.id,
          title: 'Vegetable Pulao & Dal Tadka (Demo)',
          description: 'Freshly prepared surplus lunch portions packed in food-grade insulated containers.',
          available_quantity: 50,
          quantity_unit: 'portions',
          category_name: 'Cooked Meals',
          prepared_at: new Date(Date.now() - 3600_000).toISOString(),
          safe_until: new Date(Date.now() + 4 * 3600_000).toISOString(),
          approximate_area: 'Indiranagar 100ft Road, Bengaluru',
          storage_method: 'hot_held',
          allergens: ['dairy'],
          packaging_condition: 'sealed_food_grade',
          donor_org_name: 'Green Leaf Kitchen (Demo)',
          donor_verification_status: 'verified',
          is_demo: true,
        });
      });
  }, [params.id]);

  const handleRequestFood = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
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
        }),
      });
      setStatusMsg('Request submitted! You can track approval and pickup status in your Receiver Dashboard.');
    } catch (err: any) {
      setErrorMsg(err.message || 'Sign in as a Verified Food Receiver to request food.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!listing) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <main id="main-content" className="flex-1 max-w-4xl w-full mx-auto px-4 py-8 space-y-6" aria-busy="true">
          <p className="sr-only" role="status">Loading food details…</p>
          <SkeletonBlock className="h-10 w-48 rounded-full" />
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
                {listing.donor_verification_status === 'verified' && (
                  <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-semibold flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Verified Donor</span>
                  </span>
                )}
              </div>

              <h1 className="text-2xl sm:text-3xl font-semibold text-provecho-text">{listing.title}</h1>
              <p className="text-sm text-provecho-muted leading-relaxed">{listing.description}</p>

              <dl className="grid grid-cols-1 gap-3 pt-2 text-sm">
                <div className="flex items-center gap-2.5">
                  <Package className="w-5 h-5 text-provecho-primary" aria-hidden="true" />
                  <dd><strong>{listing.available_quantity} {listing.quantity_unit}</strong> available</dd>
                </div>
                <div className="flex items-center gap-2.5">
                  <Clock className="w-5 h-5 text-provecho-accent" aria-hidden="true" />
                  <dd>Safe to eat until: <strong>{new Date(listing.safe_until).toLocaleString()}</strong></dd>
                </div>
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
                <p>Storage: <strong className="capitalize">{String(listing.storage_method || 'standard').replace('_', ' ')}</strong></p>
                <p>
                  <AlertTriangle className="w-3.5 h-3.5 inline mr-1 text-amber-700" aria-hidden="true" />
                  Allergens: <strong>{listing.allergens?.length ? listing.allergens.join(', ') : 'None declared'}</strong>
                </p>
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
              {errorMsg && <FormAlert tone="error">{errorMsg}</FormAlert>}

              {listing.status === 'suspended' && (
                <FormAlert tone="error" title="Paused for a food safety check">
                  This food can&apos;t be requested or collected while a safety report is reviewed. Please don&apos;t eat
                  or hand out any of it.
                </FormAlert>
              )}

              {!statusMsg && listing.status !== 'suspended' && (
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
                <button
                  type="button"
                  onClick={handleRequestFood}
                  disabled={submitting}
                  className="btn-primary flex-1 whitespace-nowrap !px-5"
                >
                  {submitting ? <Loader2 className="w-5 h-5 shrink-0 animate-spin" aria-hidden="true" /> : <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />}
                  {submitting ? 'Sending request…' : 'Request This Food'}
                </button>
              </div>
              )}
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
