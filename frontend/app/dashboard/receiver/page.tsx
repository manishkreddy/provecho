'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { Search, MapPin, Building2, Star, CheckCircle2, Truck } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { PickupTracker, trackerStageFor } from '@/components/PickupTracker';
import { apiRequest } from '@/services/api';
import { useApp } from '@/components/AppContext';
import { tr, trf } from '@/services/i18n-labels';
import { receiverTypeLabel } from '@/lib/receivers';
import { ReviewDonation } from '@/components/ReviewDonation';
import { HandoverCode, ReportPickupProblem } from '@/components/ReportPickupProblem';
import { CostPanel } from '@/components/CostPanel';
import {
  VEHICLE_LABEL,
  VOLUNTEER_TRACKER_STAGES,
  deliveryStatusLabel,
  volunteerTrackerStage,
} from '@/lib/logistics';
import { formatQty } from '@/lib/listings';
import { RoleGate } from '@/components/RoleGate';

const RouteMap = dynamic(() => import('@/components/RouteMap').then((m) => m.RouteMap), { ssr: false });
const OPEN_PICKUP = ['confirmed', 'volunteer_assigned', 'en_route', 'picked_up'];

const HOUR = 3600_000;

export default function ReceiverDashboardPage() {
  return (
    <RoleGate roles={['receiver', 'admin']}>
      <ReceiverDashboardPageInner />
    </RoleGate>
  );
}

function ReceiverDashboardPageInner() {
  const { t, lang } = useApp();
  const T = (s: string) => tr(lang, s);
  const [claims, setClaims] = useState<any[] | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [demoStage, setDemoStage] = useState(2);
  // undefined = still loading, null = no organisation yet
  const [org, setOrg] = useState<any>(undefined);
  const [reviewing, setReviewing] = useState<any>(null);

  const load = useCallback(() => {
    apiRequest<any[]>('/claims/mine')
      .then((rows) => setClaims(rows))
      .catch(() => {
        setClaims([]);
        setSignedOut(true);
      });
  }, []);

  useEffect(load, [load]);
  useEffect(() => {
    apiRequest<any>('/organizations/mine')
      .then(setOrg)
      .catch(() => setOrg(undefined));
  }, []);

  const updatePickup = async (pickupId: string, status: 'picked_up' | 'delivered') => {
    setBusy(pickupId);
    setNotice(null);
    try {
      await apiRequest(`/pickups/${pickupId}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
      load();
    } catch (err: any) {
      setNotice(err.message || T('Could not update the pickup. Please try again.'));
    } finally {
      setBusy(null);
    }
  };

  const switchMode = async (claimId: string, mode: 'self_pickup' | 'volunteer') => {
    setBusy(claimId);
    setNotice(null);
    try {
      await apiRequest(`/pickups/claims/${claimId}/delivery-mode`, { method: 'PATCH', body: JSON.stringify({ mode }) });
      load();
    } catch (err: any) {
      setNotice(err.message || T('Could not change how this food reaches you.'));
    } finally {
      setBusy(null);
    }
  };

  const now = Date.now();

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 w-full max-w-5xl mx-auto px-[4%] pt-10 pb-8 space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-[clamp(2.2rem,4vw,3rem)] text-provecho-text">{T('My food requests')}</h1>
            <p className="mt-2 text-provecho-muted">{T('Follow each request from approval to delivery.')}</p>
          </div>
          <Link href="/find-food" className="btn-primary">
            <Search className="w-5 h-5" aria-hidden="true" />
            {t.navFindFood}
          </Link>
        </div>

        {!signedOut && org === null && (
          <div role="status" className="p-5 rounded-3xl bg-provecho-accentTint text-provecho-accentText flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-bold">{T('Register your organisation to request food')}</p>
              <p className="text-sm">{T('Tell us about your NGO, shelter or home. The Provecho team checks it, usually within a day or two.')}</p>
            </div>
            <Link href="/dashboard/receiver/organisation" className="btn-primary">{T('Register organisation')}</Link>
          </div>
        )}
        {!signedOut && org && (
          <section
            aria-label={T('Your organisation')}
            className={`p-5 rounded-3xl flex flex-wrap items-center justify-between gap-3 ${
              org.verification_status === 'verified'
                ? 'card'
                : org.verification_status === 'pending'
                  ? 'bg-provecho-accentTint text-provecho-accentText'
                  : 'bg-red-50 text-red-800'
            }`}
          >
            <div className="flex items-start gap-3">
              <Building2 className="w-6 h-6 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-bold">
                  {org.name}{' '}
                  <span className="font-normal text-sm">
                    • {T(receiverTypeLabel(org.type))} •{' '}
                    {T(
                      org.verification_status === 'verified'
                        ? 'Verified'
                        : org.verification_status === 'pending'
                          ? 'Waiting for verification'
                          : org.verification_status === 'rejected'
                            ? 'Not verified'
                            : 'Suspended',
                    )}
                  </span>
                </p>
                <p className="text-sm">
                  {org.verification_status === 'verified'
                    ? trf(lang, '{area} • up to {n} meals a day', { area: org.approximate_area, n: org.daily_capacity_portions ?? 50 })
                    : org.verification_status === 'pending'
                      ? T('You can browse food now and request it once you are verified.')
                      : org.verification_status === 'rejected'
                        ? `${org.rejection_reason ? `${trf(lang, 'Reason: {reason}.', { reason: String(org.rejection_reason).replace(/\.$/, '') })} ` : ''}${T('Update your details and send them again.')}`
                        : T('Please contact Provecho.')}
                </p>
              </div>
            </div>
            {org.verification_status !== 'suspended' && (
              <Link href="/dashboard/receiver/organisation" className="btn-secondary !py-2.5">
                {org.verification_status === 'rejected' ? T('Fix details') : T('Edit details')}
              </Link>
            )}
          </section>
        )}

        {notice && (
          <p role="alert" className="rounded-2xl bg-red-50 border border-red-200 text-red-800 px-4 py-3 text-sm">
            {notice}
          </p>
        )}

        {claims === null ? (
          <div className="card h-48 animate-pulse" aria-hidden="true" />
        ) : claims.length > 0 ? (
          <ul className="space-y-5">
            {claims.map((claim) => {
              const byVolunteer = claim.delivery_mode === 'volunteer';
              const stage = byVolunteer
                ? volunteerTrackerStage(claim.status, claim.pickup_status)
                : trackerStageFor(claim.status, claim.pickup_status);
              const nextAction = byVolunteer
                ? claim.pickup_id && claim.pickup_status === 'picked_up'
                  ? { label: 'The food has arrived', status: 'delivered' as const }
                  : null
                : claim.pickup_id && stage === 2
                  ? { label: 'Confirm Pickup', status: 'picked_up' as const }
                  : claim.pickup_id && stage === 3
                    ? { label: 'Confirm Handover', status: 'delivered' as const }
                    : null;
              const canSwitch =
                claim.status === 'pending' || (claim.status === 'accepted' && claim.pickup_status === 'confirmed');
              return (
                <li key={claim.id} className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-lg text-provecho-text">{claim.listing_title}</p>
                      <p className="text-sm text-provecho-muted">
                        {formatQty(claim.requested_quantity)} {claim.quantity_unit}
                        {claim.approximate_area ? ` • ${trf(lang, '{area} area', { area: claim.approximate_area })}` : ''}
                        {` • ${byVolunteer ? T('brought by a volunteer') : T('you collect it')}`}
                      </p>
                    </div>
                    <span className="tag">{T(deliveryStatusLabel(claim.status, claim.pickup_status, claim.delivery_mode, claim.cost_ready))}</span>
                  </div>
                  {claim.pickup_status === 'disputed' && (
                    <p role="status" className="rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 px-4 py-3 text-sm">
                      <strong>{T('On hold:')}</strong> {T('a problem was reported')}{claim.dispute_reason ? ` ("${claim.dispute_reason}")` : ''}.{' '}
                      {T('The Provecho team will contact you.')}
                    </p>
                  )}
                  {!byVolunteer && claim.exact_pickup_address && (
                    <p className="flex items-start gap-2 rounded-2xl bg-provecho-light px-4 py-3 text-sm text-provecho-primaryDark">
                      <MapPin className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                      <span>
                        <strong>{T('Pickup address:')}</strong> {claim.exact_pickup_address}
                        {claim.pickup_instructions ? ` — ${claim.pickup_instructions}` : ''}
                      </span>
                    </p>
                  )}
                  {!byVolunteer && claim.status === 'accepted' && claim.pickup_lat != null && (
                    <RouteMap
                      title={T('Map of your pickup')}
                      directionsLabel={T('Open directions')}
                      note={claim.own_lat != null ? T('1 is your organisation, 2 the pickup. The dashed line is straight, not the road.') : undefined}
                      stops={[
                        ...(claim.own_lat != null ? [{ lat: claim.own_lat, lng: claim.own_lng, label: T('Your organisation') }] : []),
                        { lat: claim.pickup_lat, lng: claim.pickup_lng, label: T('Pickup address:').replace(/:$/, '') },
                      ]}
                    />
                  )}
                  {byVolunteer && claim.volunteer_first_name && OPEN_PICKUP.includes(claim.pickup_status) && (
                    <p className="flex items-start gap-2 rounded-2xl bg-provecho-light px-4 py-3 text-sm text-provecho-primaryDark">
                      <Truck className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                      <span>
                        <strong>{trf(lang, '{name} is bringing this', { name: claim.volunteer_first_name })}</strong>
                        {claim.volunteer_vehicle_type || claim.volunteer_vehicle_details
                          ? ` (${[claim.volunteer_vehicle_type ? T(VEHICLE_LABEL[claim.volunteer_vehicle_type] ?? '') : '', claim.volunteer_vehicle_details]
                              .filter(Boolean)
                              .join(', ')})`
                          : ''}.
                      </span>
                    </p>
                  )}
                  {claim.delivery_code && (
                    <HandoverCode
                      code={claim.delivery_code}
                      label={T('Your delivery code')}
                      hint={T('Give this to the volunteer only when the food is in your hands. It confirms the delivery.')}
                    />
                  )}
                  <PickupTracker
                    stage={stage}
                    stages={byVolunteer ? VOLUNTEER_TRACKER_STAGES : undefined}
                    timestamps={
                      byVolunteer
                        ? [claim.created_at, claim.accepted_at, claim.volunteer_assigned_at, claim.picked_up_at, claim.completed_at]
                        : [claim.listing_created_at, claim.created_at, claim.accepted_at, claim.picked_up_at, claim.completed_at]
                    }
                    nextAction={
                      nextAction
                        ? {
                            label: nextAction.label,
                            onClick: () => updatePickup(claim.pickup_id, nextAction.status),
                            disabled: busy === claim.pickup_id,
                          }
                        : undefined
                    }
                  />
                  {byVolunteer && claim.pickup_id && OPEN_PICKUP.includes(claim.pickup_status) && (
                    <CostPanel pickupId={claim.pickup_id} role="receiver" onChange={load} />
                  )}
                  {canSwitch && (
                    <p className="text-sm text-provecho-muted">
                      {T(
                        byVolunteer
                          ? claim.status === 'accepted'
                            ? claim.cost_ready === false
                              ? 'Volunteers are asked once delivery costs are agreed.'
                              : 'Waiting for a nearby volunteer to take this.'
                            : 'A volunteer will be asked once the donor accepts.'
                          : "Can't collect it yourselves?",
                      )}{' '}
                      <button
                        type="button"
                        className="font-semibold text-provecho-primary hover:underline underline-offset-4 touch-target"
                        disabled={busy === claim.id}
                        onClick={() => switchMode(claim.id, byVolunteer ? 'self_pickup' : 'volunteer')}
                      >
                        {byVolunteer ? T("We'll collect it ourselves") : T('Ask a volunteer to bring it')}
                      </button>
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                    {claim.can_review && (
                      <button type="button" className="btn-secondary !py-2 text-sm" onClick={() => setReviewing(claim)}>
                        <Star className="w-4 h-4" aria-hidden="true" /> {T('Rate this donation')}
                      </button>
                    )}
                    {claim.review_id && (
                      <span className="inline-flex items-center gap-1.5 text-sm text-provecho-primary font-semibold">
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" /> {T('You reviewed this donation')}
                      </span>
                    )}
                    {['accepted', 'completed'].includes(claim.status) && (
                      <Link
                        href={`/food/${claim.listing_id}?report=1`}
                        className="inline-flex items-center text-sm font-semibold text-red-700 hover:underline underline-offset-4 touch-target"
                      >
                        {T('Report a food safety issue with this food')}
                      </Link>
                    )}
                    {claim.pickup_id && OPEN_PICKUP.includes(claim.pickup_status) && (
                      <ReportPickupProblem pickupId={claim.pickup_id} onDone={load} />
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="space-y-4">
            <p className="text-provecho-muted">
              {signedOut ? (
                <>
                  <Link href="/login" className="font-semibold text-provecho-primary underline underline-offset-4">
                    {T('Sign in to see your requests')}
                  </Link>{' '}
                  {T('You need a verified food receiver account. Here is how tracking will look:')}
                </>
              ) : (
                T('You have no requests yet. When you request food, you can follow it here. Here is how tracking will look:')
              )}
            </p>
            <PickupTracker
              title="Vegetable Pulao & Dal Tadka • 35 meal portions"
              isDemo
              stage={demoStage}
              timestamps={[
                new Date(now - 2 * HOUR).toISOString(),
                new Date(now - 1.5 * HOUR).toISOString(),
                demoStage >= 2 ? new Date(now - 1 * HOUR).toISOString() : null,
                demoStage >= 3 ? new Date(now - 0.25 * HOUR).toISOString() : null,
                demoStage >= 4 ? new Date(now).toISOString() : null,
              ]}
              nextAction={
                demoStage === 2
                  ? { label: 'Confirm Pickup', onClick: () => setDemoStage(3) }
                  : demoStage === 3
                    ? { label: 'Confirm Handover', onClick: () => setDemoStage(4) }
                    : { label: 'Replay demo', onClick: () => setDemoStage(2) }
              }
            />
          </div>
        )}
      </main>
      <ReviewDonation
        claim={reviewing}
        onClose={() => setReviewing(null)}
        onSaved={() => {
          setNotice(null);
          load();
        }}
      />
      <Footer />
    </div>
  );
}
