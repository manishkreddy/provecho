'use client';

import React, { useEffect, useState } from 'react';
import { ShieldCheck, Users, BarChart3, AlertTriangle, Check, X } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { apiRequest } from '@/services/api';

export default function AdminDashboardPage() {
  const [overview, setOverview] = useState<any>(null);
  const [pendingOrgs, setPendingOrgs] = useState<any[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  const loadAdmin = async () => {
    try {
      const [ov, orgs] = await Promise.all([
        apiRequest('/analytics/admin-overview'),
        apiRequest<any[]>('/admin/organizations/pending'),
      ]);
      setOverview(ov);
      setPendingOrgs(orgs);
    } catch {
      setNotice('Sign in with an Administrator account for live moderation. Showing clearly labelled Demo Data.');
      setOverview({
        users: { total_users: 42, total_donors: 18, total_receivers: 15, total_volunteers: 9 },
        organizations: { verified_orgs: 12, pending_verifications: 2 },
        listings: { active_listings: 8, completed_donations: 26, expired_donations: 1 },
        cityStats: [{ city: 'Bengaluru (Demo)', listings_count: 35, portions_collected: 1240 }],
      });
    }
  };

  useEffect(() => {
    loadAdmin();
  }, []);

  const handleVerify = async (orgId: string, status: 'verified' | 'rejected') => {
    await apiRequest(`/admin/organizations/${orgId}/verify`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    loadAdmin();
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold text-provecho-text">Administration Console</h1>
            <p className="text-sm text-provecho-muted mt-1">
              Verify Food Receiver organizations, monitor city-wise activity, and review safety reports.
            </p>
          </div>
          <span className="px-3 py-1 rounded-full bg-provecho-light text-provecho-primary text-xs font-bold">
            Protected Admin View
          </span>
        </div>

        {notice && (
          <div role="status" className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-sm">
            {notice}
          </div>
        )}

        {/* KPI Grid (Inspired by Reference Image 5) */}
        {overview && (
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl p-5 border border-emerald-100 space-y-1">
              <div className="flex items-center justify-between text-provecho-muted text-xs font-semibold">
                <span>Total Users</span>
                <Users className="w-4 h-4 text-provecho-primary" aria-hidden="true" />
              </div>
              <p className="text-3xl font-extrabold">{overview.users.total_users}</p>
              <p className="text-xs text-provecho-muted">
                {overview.users.total_donors} Donors • {overview.users.total_receivers} Receivers
              </p>
            </div>
            <div className="bg-white rounded-2xl p-5 border border-emerald-100 space-y-1">
              <div className="flex items-center justify-between text-provecho-muted text-xs font-semibold">
                <span>Verified Organizations</span>
                <ShieldCheck className="w-4 h-4 text-provecho-primary" aria-hidden="true" />
              </div>
              <p className="text-3xl font-extrabold">{overview.organizations.verified_orgs}</p>
              <p className="text-xs text-amber-700 font-medium">
                {overview.organizations.pending_verifications} pending verification
              </p>
            </div>
            <div className="bg-white rounded-2xl p-5 border border-emerald-100 space-y-1">
              <div className="flex items-center justify-between text-provecho-muted text-xs font-semibold">
                <span>Completed Donations</span>
                <BarChart3 className="w-4 h-4 text-provecho-primary" aria-hidden="true" />
              </div>
              <p className="text-3xl font-extrabold">{overview.listings.completed_donations}</p>
              <p className="text-xs text-provecho-muted">{overview.listings.active_listings} active listings</p>
            </div>
            <div className="bg-white rounded-2xl p-5 border border-emerald-100 space-y-1">
              <div className="flex items-center justify-between text-provecho-muted text-xs font-semibold">
                <span>Expired Listings</span>
                <AlertTriangle className="w-4 h-4 text-provecho-accent" aria-hidden="true" />
              </div>
              <p className="text-3xl font-extrabold">{overview.listings.expired_donations}</p>
              <p className="text-xs text-provecho-muted">Auto-monitored by BullMQ</p>
            </div>
          </section>
        )}

        {/* Pending Organization Verifications */}
        <section className="bg-white rounded-3xl border border-emerald-100 p-6 space-y-4">
          <h2 className="text-xl font-bold">Pending Organization Verifications</h2>
          {pendingOrgs.length === 0 ? (
            <p className="text-sm text-provecho-muted">No pending verification requests at the moment.</p>
          ) : (
            <div className="divide-y divide-emerald-100">
              {pendingOrgs.map((org) => (
                <div key={org.id} className="py-4 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="font-bold">{org.name}</p>
                    <p className="text-sm text-provecho-muted">
                      {org.type} • {org.city} ({org.owner_email})
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleVerify(org.id, 'verified')}
                      className="touch-target px-4 py-2 rounded-xl bg-provecho-primary text-white text-sm font-semibold flex items-center gap-1.5"
                    >
                      <Check className="w-4 h-4" aria-hidden="true" />
                      <span>Approve</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleVerify(org.id, 'rejected')}
                      className="touch-target px-4 py-2 rounded-xl border border-red-200 text-red-700 text-sm font-semibold flex items-center gap-1.5"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                      <span>Reject</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* City-wise Activity */}
        {overview?.cityStats && (
          <section className="bg-white rounded-3xl border border-emerald-100 p-6 space-y-4">
            <h2 className="text-xl font-bold">City-Wise Redistribution Summary</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-emerald-100 text-xs uppercase text-provecho-muted">
                    <th className="py-2 pr-4">City</th>
                    <th className="py-2 pr-4">Total Listings</th>
                    <th className="py-2">Portions Collected</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-50">
                  {overview.cityStats.map((row: any) => (
                    <tr key={row.city}>
                      <td className="py-3 pr-4 font-semibold">{row.city}</td>
                      <td className="py-3 pr-4">{row.listings_count}</td>
                      <td className="py-3">{row.portions_collected}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
      <Footer />
    </div>
  );
}
