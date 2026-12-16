'use client';

import React, { useEffect, useState } from 'react';
import { ShieldCheck, Users, BarChart3, AlertTriangle, Check, X } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { apiRequest } from '@/services/api';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { FormAlert } from '@/components/FormAlert';
import { SkeletonBlock } from '@/components/Skeletons';
import { AdminIncidents } from '@/components/admin/AdminIncidents';
import { AdminVolunteers } from '@/components/admin/AdminVolunteers';
import { AdminReviewDisputes } from '@/components/admin/AdminReviewDisputes';
import { AdminLogistics } from '@/components/admin/AdminLogistics';
import { AdminCosts } from '@/components/admin/AdminCosts';
import { AdminSecurity } from '@/components/admin/AdminSecurity';
import { AdminAuditLog } from '@/components/admin/AdminAuditLog';
import { AdminUsers } from '@/components/admin/AdminUsers';
import { TwoStepCode } from '@/components/TwoStepCode';
import { OrgDocuments } from '@/components/admin/OrgDocuments';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/services/supabase';
import { useApp } from '@/components/AppContext';
import { tr, trf } from '@/services/i18n-labels';

type Decision = { org: any; status: 'verified' | 'rejected' };

export default function AdminDashboardPage() {
  const { lang } = useApp();
  const T = (s: string) => tr(lang, s);
  const [overview, setOverview] = useState<any>(null);
  const [pendingOrgs, setPendingOrgs] = useState<any[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState<Decision | null>(null);
  const [result, setResult] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  // True once the admin endpoints answered, i.e. a real admin is signed in (not the demo preview).
  const [live, setLive] = useState(false);
  // Set when admin tools need the authenticator code first.
  const [twoStep, setTwoStep] = useState<{ enrolled: boolean } | null>(null);

  const router = useRouter();
  // Nothing of the console renders until we know the visitor is a signed-in admin.
  const [gate, setGate] = useState<'checking' | 'allowed' | 'not_admin'>('checking');

  const loadAdmin = async () => {
    const session = supabase ? (await supabase.auth.getSession()).data.session : null;
    if (!session) {
      router.replace('/login');
      return;
    }
    const me = await apiRequest('/auth/me').catch(() => null);
    if (!me?.user) {
      router.replace('/login');
      return;
    }
    if (me.user.role !== 'admin') {
      setGate('not_admin');
      return;
    }
    setGate('allowed');
    if (me.mfa?.required && !me.mfa.satisfied) {
      setTwoStep({ enrolled: me.mfa.enrolled });
      return;
    }
    setTwoStep(null);
    try {
      const [ov, orgs] = await Promise.all([
        apiRequest('/analytics/admin-overview'),
        apiRequest<any[]>('/admin/organizations/pending'),
      ]);
      setOverview(ov);
      setPendingOrgs(orgs);
      setNotice(null);
      setLive(true);
    } catch (err: any) {
      setNotice(err?.message || T('Could not load the admin tools. Please refresh the page.'));
    }
  };

  useEffect(() => {
    loadAdmin();
  }, []);

  // Runs only after the admin confirms in the dialog.
  const handleVerify = async ({ org, status }: Decision) => {
    setResult(null);
    try {
      await apiRequest(`/admin/organizations/${org.id}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setResult({
        tone: 'success',
        text:
          status === 'verified'
            ? trf(lang, org.owner_role === 'donor' ? '{name} is now verified and gets the verified donor badge.' : '{name} is now verified and can request food.', { name: org.name })
            : trf(lang, '{name} was rejected.', { name: org.name }),
      });
      await loadAdmin();
    } catch (err: any) {
      setResult({ tone: 'error', text: err?.message || T('Could not save that decision. Please try again.') });
    } finally {
      setPending(null);
    }
  };

  if (gate !== 'allowed') {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <main id="main-content" className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-16">
          {gate === 'checking' ? (
            <p role="status" className="text-provecho-muted">{T('Checking your sign-in…')}</p>
          ) : (
            <FormAlert tone="info" title={T('Admins only')}>
              {T('This page is only for Provecho administrators.')}{' '}
              <Link href="/dashboard/account" className="underline font-semibold">{T('Go to your account')}</Link>
            </FormAlert>
          )}
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold text-provecho-text">{T('Administration Console')}</h1>
            <p className="text-sm text-provecho-muted mt-1">
              {T('Verify donor and receiver organizations, monitor city-wise activity, and review safety reports.')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/dashboard/account" className="inline-flex items-center min-h-[44px] text-sm font-semibold text-provecho-primary underline underline-offset-2">
              {T('Account and two-step sign-in')}
            </Link>
            <span className="px-3 py-1 rounded-full bg-provecho-light text-provecho-primary text-xs font-bold">
              {T('Protected Admin View')}
            </span>
          </div>
        </div>

        {twoStep && <TwoStepCode enrolled={twoStep.enrolled} onDone={loadAdmin} />}

        {notice && (
          <div role="status" className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-sm">
            {notice}
          </div>
        )}

        {result && <FormAlert tone={result.tone}>{result.text}</FormAlert>}

        {!overview && !twoStep && (
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" aria-busy="true" aria-label={T('Loading figures')}>
            {[0, 1, 2, 3].map((i) => (
              <SkeletonBlock key={i} className="h-32" />
            ))}
          </section>
        )}

        {/* KPI Grid (Inspired by Reference Image 5) */}
        {overview && (
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl p-5 border border-emerald-100 space-y-1">
              <div className="flex items-center justify-between text-provecho-muted text-xs font-semibold">
                <span>{T('Total Users')}</span>
                <Users className="w-4 h-4 text-provecho-primary" aria-hidden="true" />
              </div>
              <p className="text-3xl font-extrabold">{overview.users.total_users}</p>
              <p className="text-xs text-provecho-muted">
                {trf(lang, '{donors} Donors • {receivers} Receivers', { donors: overview.users.total_donors, receivers: overview.users.total_receivers })}
              </p>
            </div>
            <div className="bg-white rounded-2xl p-5 border border-emerald-100 space-y-1">
              <div className="flex items-center justify-between text-provecho-muted text-xs font-semibold">
                <span>{T('Verified Organizations')}</span>
                <ShieldCheck className="w-4 h-4 text-provecho-primary" aria-hidden="true" />
              </div>
              <p className="text-3xl font-extrabold">{overview.organizations.verified_orgs}</p>
              <p className="text-xs text-amber-700 font-medium">
                {trf(lang, '{n} pending verification', { n: overview.organizations.pending_verifications })}
              </p>
            </div>
            <div className="bg-white rounded-2xl p-5 border border-emerald-100 space-y-1">
              <div className="flex items-center justify-between text-provecho-muted text-xs font-semibold">
                <span>{T('Completed Donations')}</span>
                <BarChart3 className="w-4 h-4 text-provecho-primary" aria-hidden="true" />
              </div>
              <p className="text-3xl font-extrabold">{overview.listings.completed_donations}</p>
              <p className="text-xs text-provecho-muted">{trf(lang, '{n} active listings', { n: overview.listings.active_listings })}</p>
            </div>
            <div className="bg-white rounded-2xl p-5 border border-emerald-100 space-y-1">
              <div className="flex items-center justify-between text-provecho-muted text-xs font-semibold">
                <span>{T('Expired Listings')}</span>
                <AlertTriangle className="w-4 h-4 text-provecho-accent" aria-hidden="true" />
              </div>
              <p className="text-3xl font-extrabold">{overview.listings.expired_donations}</p>
              <p className="text-xs text-provecho-muted">{T('Expired automatically every minute')}</p>
            </div>
          </section>
        )}

        {live && <AdminIncidents />}
        {live && <AdminLogistics />}
        {live && <AdminCosts />}
        {live && <AdminSecurity />}
        {live && <AdminUsers />}

        {!twoStep && (
        <section className="bg-white rounded-3xl border border-emerald-100 p-6 space-y-4">
          <h2 className="text-xl font-bold">{T('Pending Organization Verifications')}</h2>
          {pendingOrgs.length === 0 ? (
            <p className="text-sm text-provecho-muted">{T('No pending verification requests at the moment.')}</p>
          ) : (
            <div className="divide-y divide-emerald-100">
              {pendingOrgs.map((org) => (
                <div key={org.id} className="py-4 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="font-bold flex flex-wrap items-center gap-2">
                      {org.name}
                      <span className="rounded-full bg-provecho-tint border border-provecho-border px-2 py-0.5 text-xs font-semibold capitalize">
                        {org.owner_role === 'donor' ? T('Donor') : T('Receiver')}
                      </span>
                    </p>
                    <p className="text-sm text-provecho-muted capitalize">
                      {String(org.donor_subtype || org.type).replace(/_/g, ' ')} • {org.approximate_area}, {org.city} ({org.owner_email})
                    </p>
                    <p className="text-sm text-provecho-muted">
                      {org.fssai_number ? trf(lang, 'FSSAI {n}', { n: org.fssai_number }) : T('No FSSAI number given')}
                      {org.registration_number ? ` • ${trf(lang, 'Reg. {n}', { n: org.registration_number })}` : ''}
                    </p>
                    <p className="text-sm text-provecho-muted">{trf(lang, 'Address: {address}', { address: org.exact_address })}</p>
                    <OrgDocuments docs={org.documents} />
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPending({ org, status: 'verified' })}
                      className="touch-target px-4 py-2 rounded-xl bg-provecho-primary text-white text-sm font-semibold flex items-center gap-1.5 hover:bg-provecho-primaryDark transition-colors"
                    >
                      <Check className="w-4 h-4" aria-hidden="true" />
                      <span>{T('Approve')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPending({ org, status: 'rejected' })}
                      className="touch-target px-4 py-2 rounded-xl border border-red-200 text-red-700 text-sm font-semibold flex items-center gap-1.5 hover:bg-red-50 transition-colors"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                      <span>{T('Reject')}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
        )}

        {live && <AdminVolunteers />}
        {live && <AdminReviewDisputes />}
        {live && <AdminAuditLog />}

        {/* City-wise Activity */}
        {overview?.cityStats && (
          <section className="bg-white rounded-3xl border border-emerald-100 p-6 space-y-4">
            <h2 className="text-xl font-bold">{T('City-Wise Redistribution Summary')}</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-emerald-100 text-xs uppercase text-provecho-muted">
                    <th className="py-2 pr-4">{T('City')}</th>
                    <th className="py-2 pr-4">{T('Total Listings')}</th>
                    <th className="py-2">{T('Portions Collected')}</th>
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
      <ConfirmDialog
        open={pending !== null}
        tone={pending?.status === 'rejected' ? 'danger' : 'primary'}
        title={pending?.status === 'rejected' ? trf(lang, 'Reject {name}?', { name: pending?.org.name ?? '' }) : trf(lang, 'Approve {name}?', { name: pending?.org.name ?? '' })}
        body={
          pending?.status === 'rejected'
            ? pending?.org.owner_role === 'donor'
              ? T('They will not be able to publish donations until they update their details and are reviewed again.')
              : T('They will not be able to request food. They would need to apply again to be reviewed.')
            : pending?.org.owner_role === 'donor'
              ? T('They will get the verified donor badge and no limit on open donations. Check the FSSAI number first.')
              : T('They will be marked as a verified receiver and can start requesting food from donors.')
        }
        confirmLabel={pending?.status === 'rejected' ? T('Reject organization') : T('Approve organization')}
        onConfirm={() => (pending ? handleVerify(pending) : undefined)}
        onCancel={() => setPending(null)}
      />
      <Footer />
    </div>
  );
}
