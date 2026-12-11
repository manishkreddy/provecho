'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { PlusCircle, Check, X, Package, HeartHandshake, Clock } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { apiRequest } from '@/services/api';
import { PickupTracker, trackerStageFor } from '@/components/PickupTracker';

export default function DonorDashboardPage() {
  const [listings, setListings] = useState<any[]>([]);
  const [claims, setClaims] = useState<any[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  const loadData = async () => {
    try {
      const [myListings, myClaims] = await Promise.all([
        apiRequest<any[]>('/listings/mine'),
        apiRequest<any[]>('/claims/mine'),
      ]);
      setListings(myListings);
      setClaims(myClaims);
    } catch {
      setNotice('Sign in as a Donor to manage live donations. Showing demonstration layout.');
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleDecision = async (claimId: string, action: 'accept' | 'reject') => {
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
            <h1 className="text-[clamp(2.2rem,4vw,3rem)] text-provecho-text">Donor Dashboard</h1>
            <p className="text-sm text-provecho-muted mt-1">
              Manage your surplus food listings and approve requests from verified Food Receivers.
            </p>
          </div>
          <Link
            href="/donate"
            className="touch-target px-6 py-3.5 rounded-full bg-provecho-primary text-white font-bold flex items-center gap-2 shadow-sm hover:bg-provecho-primaryDark transition"
          >
            <PlusCircle className="w-5 h-5" aria-hidden="true" />
            <span>Donate Food</span>
          </Link>
        </div>

        {notice && (
          <div role="status" className="p-4 rounded-2xl bg-provecho-light border border-emerald-200 text-provecho-primary text-sm">
            {notice}
          </div>
        )}

        {/* Impact Summary */}
        <section aria-label="Donor impact summary" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl p-5 border border-emerald-100 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-provecho-light text-provecho-primary flex items-center justify-center">
              <Package className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <p className="text-2xl font-extrabold">{listings.filter((l) => l.status === 'active').length}</p>
              <p className="text-xs text-provecho-muted font-medium">Active Donations</p>
            </div>
          </div>
          <div className="bg-white rounded-2xl p-5 border border-emerald-100 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
              <Clock className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <p className="text-2xl font-extrabold">{claims.filter((c) => c.status === 'pending').length}</p>
              <p className="text-xs text-provecho-muted font-medium">Pending Requests</p>
            </div>
          </div>
          <div className="bg-white rounded-2xl p-5 border border-emerald-100 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-100 text-provecho-primary flex items-center justify-center">
              <HeartHandshake className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <p className="text-2xl font-extrabold">{listings.filter((l) => l.status === 'completed').length}</p>
              <p className="text-xs text-provecho-muted font-medium">Completed Donations</p>
            </div>
          </div>
        </section>

        {/* Pending Requests */}
        <section className="bg-white rounded-3xl border border-emerald-100 p-6 space-y-4">
          <h2 className="text-xl font-bold">Incoming Food Requests</h2>
          {claims.length === 0 ? (
            <p className="text-sm text-provecho-muted py-4">No requests yet. Publish a donation to connect with nearby shelters.</p>
          ) : (
            <div className="divide-y divide-emerald-100">
              {claims.map((claim) => (
                <div key={claim.id} className="py-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="font-bold text-provecho-text">{claim.receiver_org_name}</p>
                    <p className="text-sm text-provecho-muted">
                      Requested <strong>{claim.requested_quantity} {claim.quantity_unit}</strong> of {claim.listing_title}
                    </p>
                    <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-provecho-light text-provecho-primary capitalize">
                      {claim.status}
                    </span>
                  </div>
                  {claim.status === 'pending' && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleDecision(claim.id, 'accept')}
                        className="touch-target px-4 py-2 rounded-xl bg-provecho-primary text-white text-sm font-semibold flex items-center gap-1.5"
                      >
                        <Check className="w-4 h-4" aria-hidden="true" />
                        <span>Accept</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDecision(claim.id, 'reject')}
                        className="touch-target px-4 py-2 rounded-xl border border-red-200 text-red-700 text-sm font-semibold flex items-center gap-1.5"
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                        <span>Decline</span>
                      </button>
                    </div>
                  )}
                </div>
                {['accepted', 'completed'].includes(claim.status) && (
                  <PickupTracker
                    stage={trackerStageFor(claim.status, claim.pickup_status)}
                    timestamps={[null, claim.created_at, claim.accepted_at, null, claim.completed_at]}
                  />
                )}
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
      <Footer />
    </div>
  );
}
