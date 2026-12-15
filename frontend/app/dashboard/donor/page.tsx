'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { PlusCircle, Check, X, Package, HeartHandshake, Clock, Pencil, UserCog, FileText } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { apiRequest } from '@/services/api';
import { HandoverCode, ReportPickupProblem } from '@/components/ReportPickupProblem';
import { CostPanel } from '@/components/CostPanel';
import { VEHICLE_LABEL, VOLUNTEER_TRACKER_STAGES, deliveryStatusLabel, volunteerTrackerStage } from '@/lib/logistics';
import { PickupTracker, trackerStageFor } from '@/components/PickupTracker';
import { DEMO_NGOS } from '@/lib/demoNgos';
import { DonorSafetyReviews } from '@/components/DonorSafetyReviews';
import { EditDonation } from '@/components/EditDonation';
import { VerifiedDonorBadge } from '@/components/DonorBadge';
import { TRUST_TEXT, donorCategoryLabel } from '@/lib/donors';
import { DonorBadges } from '@/components/DonorBadges';
import { RatingSummaryCard, ReviewList } from '@/components/DonorRating';
import { Stars } from '@/components/Stars';
import { ratingNote } from '@/lib/reviews';
import { useApp } from '@/components/AppContext';
import { localeFor, tr, trf } from '@/services/i18n-labels';
import { formatQty } from '@/lib/listings';

const STATUS_LABEL: Record<string, string> = {
  draft: 'Draft',
  active: 'Open',
  partially_claimed: 'Partly requested',
  claimed: 'Fully requested',
  completed: 'Completed',
  expired: 'Expired',
  cancelled: 'Cancelled',
  removed: 'Removed',
  suspended: 'Paused for safety check',
};
const EDITABLE = ['draft', 'active', 'partially_claimed'];

const MIN = 60_000;

/**
 * Pending requests first, fair-share ones (no food recently) at the top of
 * those, then everything else newest first as the API sends it.
 */
function fairOrder(claims: any[]) {
  const rank = (c: any) => (c.status === 'pending' ? (c.receiver_fair_share ? 0 : 1) : 2);
  return claims.map((c, i) => ({ c, i })).sort((a, b) => rank(a.c) - rank(b.c) || a.i - b.i).map((x) => x.c);
}

/** Sample incoming requests from fictional receivers, shown only when signed out. */
function demoClaims() {
  const now = Date.now();
  const rows: [number, number, string, string][] = [
    [0, 20, 'portions', 'Vegetable Pulao & Dal Tadka'],
    [1, 40, 'portions', 'Vegetable Pulao & Dal Tadka'],
    [4, 15, 'portions', 'Paneer Butter Masala & Jeera Rice'],
    [2, 10, 'packets', 'Whole Wheat Bread Loaves'],
  ];
  return rows.map(([ngo, qty, unit, title], i) => ({
    id: `demo-claim-${i}`,
    receiver_org_name: DEMO_NGOS[ngo].name,
    receiver_area: DEMO_NGOS[ngo].area,
    requested_quantity: qty,
    quantity_unit: unit,
    listing_title: title,
    status: i === 3 ? 'accepted' : 'pending',
    created_at: new Date(now - (i + 1) * 12 * MIN).toISOString(),
    accepted_at: i === 3 ? new Date(now - 20 * MIN).toISOString() : null,
    is_demo: true,
  }));
}

export default function DonorDashboardPage() {
  const { t, lang } = useApp();
  const T = (s: string) => tr(lang, s);
  const [listings, setListings] = useState<any[]>([]);
  const [claims, setClaims] = useState<any[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [demo, setDemo] = useState(false);
  const [me, setMe] = useState<any>(null);
  const [editing, setEditing] = useState<any>(null);

  const loadData = async () => {
    try {
      const [myListings, myClaims] = await Promise.all([
        apiRequest<any[]>('/listings/mine'),
        apiRequest<any[]>('/claims/mine'),
      ]);
      setListings(myListings);
      setClaims(myClaims);
      apiRequest<any>('/donors/me').then(setMe).catch(() => setMe(null));
    } catch {
      setNotice('Sign in as a donor to manage your real donations. Below are sample requests from fictional receivers (Demo Data) so you can try accepting one.');
      setDemo(true);
      setClaims(demoClaims());
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const ratingText = (r: any) => {
    if (!r || r.count === 0) return T('No reviews yet');
    const n = trf(lang, r.count === 1 ? '{count} review' : '{count} reviews', { count: r.count });
    const note = ratingNote(r);
    return note.startsWith('New:') ? trf(lang, 'New: {n} so far', { n }) : trf(lang, 'from {n}', { n });
  };

  const requestedLine = (claim: any) => {
    const [before, after] = trf(lang, 'Requested {qty} of {title}', { qty: '\u0000', title: claim.listing_title }).split('\u0000');
    return (
      <>
        {before}
        <strong>{formatQty(claim.requested_quantity)} {claim.quantity_unit}</strong>
        {after}
      </>
    );
  };

  const handleDecision = async (claimId: string, action: 'accept' | 'reject') => {
    if (demo) {
      setClaims((cs) =>
        cs.map((c) =>
          c.id === claimId
            ? { ...c, status: action === 'accept' ? 'accepted' : 'rejected', accepted_at: action === 'accept' ? new Date().toISOString() : null }
            : c,
        ),
      );
      return;
    }
    try {
      await apiRequest(`/claims/${claimId}/${action}`, { method: 'PATCH', body: JSON.stringify({}) });
      loadData();
    } catch (err: any) {
      setNotice(err.message);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-[clamp(2.2rem,4vw,3rem)] text-provecho-text">{T('Donor Dashboard')}</h1>
            <p className="text-sm text-provecho-muted mt-1">
              {T('Manage your surplus food listings and approve requests from verified Food Receivers.')}
            </p>
          </div>
          <Link
            href="/donate"
            className="touch-target px-6 py-3.5 rounded-full bg-provecho-primary text-white font-bold flex items-center gap-2 shadow-sm hover:bg-provecho-primaryDark transition"
          >
            <PlusCircle className="w-5 h-5" aria-hidden="true" />
            <span>{t.navDonateFood}</span>
          </Link>
        </div>

        {notice && (
          <div role="status" className="p-4 rounded-2xl bg-provecho-light border border-emerald-200 text-provecho-primary text-sm">
            {T(notice)}
          </div>
        )}

        {!demo && me && me.trust === 'profile_incomplete' && (
          <div role="status" className="p-5 rounded-3xl bg-provecho-accentTint text-provecho-accentText flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-bold">{T('Finish your donor profile to publish food')}</p>
              <p className="text-sm">{T('Tell receivers who you are: a restaurant, caterer, hostel, hotel, household or other donor.')}</p>
            </div>
            <Link href="/dashboard/donor/profile" className="btn-primary">{T('Set up profile')}</Link>
          </div>
        )}

        {!demo && me && me.trust !== 'profile_incomplete' && (
          <section aria-label={T('Your donor profile')} className="card p-5 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="font-bold text-lg flex flex-wrap items-center gap-2">
                {me.display_name}
                {me.trust === 'verified' ? (
                  <VerifiedDonorBadge />
                ) : (
                  <span className="rounded-full bg-provecho-tint border border-provecho-border px-2.5 py-1 text-xs font-semibold">
                    {T(TRUST_TEXT[me.trust as keyof typeof TRUST_TEXT]?.label ?? '')}
                  </span>
                )}
              </p>
              <p className="text-sm text-provecho-muted">
                {T(donorCategoryLabel(me.donor_category))} • {me.public_area}
                {me.active_listing_limit ? ` • ${trf(lang, 'up to {n} open donations at a time', { n: me.active_listing_limit })}` : ''}
              </p>
              <p className="flex flex-wrap items-center gap-2 text-sm">
                {me.rating?.count > 0 && (
                  <>
                    <Stars value={Number(me.rating.average)} />
                    <strong>{Number(me.rating.average).toFixed(1)}</strong>
                  </>
                )}
                <span className="text-provecho-muted">{ratingText(me.rating)}</span>
              </p>
              <DonorBadges badges={me.badges} />
            </div>
            <div className="flex flex-wrap gap-2">
              {me.is_public && (
                <Link href={`/donors/${me.id}`} className="btn-secondary !py-2.5">{T('Public profile')}</Link>
              )}
              <Link href="/dashboard/donor/profile" className="btn-secondary !py-2.5">
                <UserCog className="w-4 h-4" aria-hidden="true" /> {T('Edit profile')}
              </Link>
              <Link href="/dashboard/donor/report" className="btn-secondary !py-2.5">
                <FileText className="w-4 h-4" aria-hidden="true" /> {T('Reports & certificates')}
              </Link>
            </div>
          </section>
        )}

        {!demo && <DonorSafetyReviews />}

        {!demo && me && me.trust !== 'profile_incomplete' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            <RatingSummaryCard rating={me.rating} />
            <ReviewList own />
          </div>
        )}

        {/* Impact Summary */}
        <section aria-label={T('Donor impact summary')} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl p-5 border border-emerald-100 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-provecho-light text-provecho-primary flex items-center justify-center">
              <Package className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <p className="text-2xl font-extrabold">{listings.filter((l) => l.is_claimable).length}</p>
              <p className="text-xs text-provecho-muted font-medium">{T('Active Donations')}</p>
            </div>
          </div>
          <div className="bg-white rounded-2xl p-5 border border-emerald-100 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
              <Clock className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <p className="text-2xl font-extrabold">{claims.filter((c) => c.status === 'pending').length}</p>
              <p className="text-xs text-provecho-muted font-medium">{T('Pending Requests')}</p>
            </div>
          </div>
          <div className="bg-white rounded-2xl p-5 border border-emerald-100 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-100 text-provecho-primary flex items-center justify-center">
              <HeartHandshake className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <p className="text-2xl font-extrabold">{me ? me.completed_donations : listings.filter((l) => l.completed_requests > 0).length}</p>
              <p className="text-xs text-provecho-muted font-medium">{T('Completed Donations')}</p>
            </div>
          </div>
        </section>

        {/* Pending Requests */}
        <section className="bg-white rounded-3xl border border-emerald-100 p-6 space-y-4">
          <h2 className="text-xl font-bold">{T('Incoming Food Requests')}</h2>
          {claims.length === 0 ? (
            <p className="text-sm text-provecho-muted py-4">{T('No requests yet. Publish a donation to connect with nearby shelters.')}</p>
          ) : (
            <div className="divide-y divide-emerald-100">
              {claims.some((c) => c.status === 'pending' && c.receiver_fair_share) && (
                <p className="text-xs text-provecho-muted pb-3">
                  {T("Requests marked Fair share come from places that haven't had food recently. If you can't serve everyone, please consider them first.")}
                </p>
              )}
              {fairOrder(claims).map((claim) => (
                <div key={claim.id} className="py-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="font-bold text-provecho-text flex flex-wrap items-center gap-2">
                      {claim.receiver_org_name}
                      {claim.is_demo && (
                        <span className="rounded-full bg-provecho-tint text-provecho-muted border border-provecho-border px-2 py-0.5 text-xs font-semibold">
                          {T('Demo Data')}
                        </span>
                      )}
                    </p>
                    <p className="text-sm text-provecho-muted">
                      {requestedLine(claim)}
                    </p>
                    <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-provecho-light text-provecho-primary capitalize">
                      {T(claim.status)}
                    </span>
                    {claim.status === 'pending' && claim.receiver_fair_share && (
                      <span
                        className="inline-block mt-1 ml-2 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200"
                        title={T("Fair share: this place hasn't had food through Provecho in the last 7 days.")}
                      >
                        {claim.receiver_days_since_food == null
                          ? T('Fair share: first food through Provecho')
                          : trf(lang, 'Fair share: no food for {n} days', { n: claim.receiver_days_since_food })}
                      </span>
                    )}
                    {claim.status === 'pending' && claim.receiver_collections_30d > 0 && (
                      <p className="text-xs text-provecho-muted mt-1">
                        {trf(lang, 'Got food {n} times in the last 30 days', { n: claim.receiver_collections_30d })}
                      </p>
                    )}
                  </div>
                  {claim.status === 'pending' && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleDecision(claim.id, 'accept')}
                        className="touch-target px-4 py-2 rounded-xl bg-provecho-primary text-white text-sm font-semibold flex items-center gap-1.5"
                      >
                        <Check className="w-4 h-4" aria-hidden="true" />
                        <span>{T('Accept')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDecision(claim.id, 'reject')}
                        className="touch-target px-4 py-2 rounded-xl border border-red-200 text-red-700 text-sm font-semibold flex items-center gap-1.5"
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                        <span>{T('Decline')}</span>
                      </button>
                    </div>
                  )}
                </div>
                {['accepted', 'completed'].includes(claim.status) && claim.delivery_mode === 'volunteer' && (
                  <>
                    <p className="text-sm text-provecho-muted">
                      {T(deliveryStatusLabel(claim.status, claim.pickup_status, 'volunteer', claim.cost_ready))}
                      {claim.volunteer_first_name && ['volunteer_assigned', 'en_route'].includes(claim.pickup_status)
                        ? `${trf(lang, ': {name} will collect it', { name: claim.volunteer_first_name })}${
                          claim.volunteer_vehicle_type
                            ? trf(lang, ' by {vehicle}', { vehicle: T(VEHICLE_LABEL[claim.volunteer_vehicle_type] ?? 'vehicle').toLowerCase() })
                            : ''
                        }${claim.volunteer_vehicle_details ? ` (${claim.volunteer_vehicle_details})` : ''}.`
        : '.'}
                    </p>
                    {claim.pickup_code && (
                      <HandoverCode
                        code={claim.pickup_code}
                        label={T('Pickup code for the volunteer')}
                        hint={T('Give this to the volunteer when you hand over the food. It confirms they collected it.')}
                      />
                    )}
                    {claim.pickup_id && !claim.is_demo && ['confirmed', 'volunteer_assigned', 'en_route', 'picked_up', 'delivered'].includes(claim.pickup_status) && (
                      <CostPanel pickupId={claim.pickup_id} role="donor" onChange={loadData} />
                    )}
                    <PickupTracker
                      stage={volunteerTrackerStage(claim.status, claim.pickup_status)}
                      stages={VOLUNTEER_TRACKER_STAGES}
                      timestamps={[claim.created_at, claim.accepted_at, claim.volunteer_assigned_at, claim.picked_up_at, claim.completed_at]}
                    />
                  </>
                )}
                {['accepted', 'completed'].includes(claim.status) && claim.delivery_mode !== 'volunteer' && (
                  <PickupTracker
                    stage={trackerStageFor(claim.status, claim.pickup_status)}
                    timestamps={[null, claim.created_at, claim.accepted_at, null, claim.completed_at]}
                  />
                )}
                {claim.pickup_status === 'disputed' && (
                  <p role="status" className="rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 px-4 py-3 text-sm">
                    <strong>{T('On hold:')}</strong> {T('a problem was reported')}{claim.dispute_reason ? ` ("${claim.dispute_reason}")` : ''}.{' '}
                    {T('The Provecho team will contact you.')}
                  </p>
                )}
                {claim.pickup_id && ['confirmed', 'volunteer_assigned', 'en_route', 'picked_up'].includes(claim.pickup_status) && !claim.is_demo && (
                  <ReportPickupProblem pickupId={claim.pickup_id} onDone={loadData} />
                )}
                </div>
              ))}
            </div>
          )}
        </section>
        {!demo && (
          <section className="bg-white rounded-3xl border border-emerald-100 p-6 space-y-4">
            <h2 className="text-xl font-bold">{T('Your donations')}</h2>
            {listings.length === 0 ? (
              <p className="text-sm text-provecho-muted py-4">
                {T('Nothing yet.')}{' '}
                <Link href="/donate" className="font-semibold underline">{T('Donate food')}</Link> {T('to get started.')}
              </p>
            ) : (
              <ul className="divide-y divide-emerald-100">
                {listings.map((l) => (
                  <li key={l.id} className="py-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-bold">{l.title}</p>
                      <p className="text-sm text-provecho-muted">
                        {l.category_name} • {Number(l.total_quantity)} {l.quantity_unit}
                        {l.quantity_delivered > 0 ? ` • ${trf(lang, '{n} collected', { n: l.quantity_delivered })}` : ''} •{' '}
                        {new Date(l.created_at).toLocaleDateString(localeFor(lang))}
                      </p>
                      <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-provecho-light text-provecho-primary">
                        {l.status === 'active' && !l.is_claimable ? T('Past pickup time') : T(STATUS_LABEL[l.status] ?? l.status)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {l.status !== 'draft' && (
                        <Link href={`/food/${l.id}`} className="btn-secondary !py-2 text-sm">{T('View')}</Link>
                      )}
                      {EDITABLE.includes(l.status) && (
                        <button type="button" className="btn-secondary !py-2 text-sm" onClick={() => setEditing(l)}>
                          <Pencil className="w-4 h-4" aria-hidden="true" /> {T('Edit')}
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </main>
      <EditDonation listing={editing} onClose={() => setEditing(null)} onSaved={loadData} />
      <Footer />
    </div>
  );
}
