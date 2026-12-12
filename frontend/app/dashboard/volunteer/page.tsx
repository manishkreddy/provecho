'use client';

import React, { useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { Truck, CheckCircle2, MapPin, Loader2, Route, Clock, Building2, Store, Navigation } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { FormAlert } from '@/components/FormAlert';
import { ReportPickupProblem } from '@/components/ReportPickupProblem';
import { apiRequest } from '@/services/api';
import { BENGALURU_CENTRE } from '@/lib/listings';
import { VEHICLE_LABEL, VEHICLE_OPTIONS, formatKm } from '@/lib/logistics';
import { rupees, whoPays } from '@/lib/costs';

const LocationPicker = dynamic(() => import('@/components/LocationPicker').then((m) => m.LocationPicker), {
  ssr: false,
  loading: () => <div className="h-64 rounded-[20px] bg-provecho-light animate-pulse" />,
});

type VolunteerProfile = {
  verification_status: 'pending' | 'verified' | 'rejected' | 'suspended';
  rejection_reason?: string | null;
  is_available?: boolean;
  area_label?: string | null;
  service_radius_km?: number;
  vehicle_type?: string;
  vehicle_details?: string | null;
  lat?: number | null;
  lng?: number | null;
  profile_ready?: boolean;
  completed_tasks_count?: number;
  total_distance_km?: number;
};

type Tasks = {
  can_see_open_tasks: boolean;
  available: any[];
  assigned: any[];
  completed: any[];
  totals: { completed_tasks: number; distance_km: number };
};

const EMPTY_TASKS: Tasks = { can_see_open_tasks: false, available: [], assigned: [], completed: [], totals: { completed_tasks: 0, distance_km: 0 } };

function fmtTime(iso?: string | null) {
  if (!iso) return null;
  return new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

function timeLeft(iso?: string | null) {
  if (!iso) return null;
  const mins = Math.round((new Date(iso).getTime() - Date.now()) / 60000);
  if (mins <= 0) return 'Past safe time';
  return mins < 60 ? `${mins} min left` : `${Math.floor(mins / 60)} h ${mins % 60} min left`;
}

function ProfileForm({ profile, onSaved }: { profile: VolunteerProfile; onSaved: (p: VolunteerProfile) => void }) {
  const [form, setForm] = useState({
    areaLabel: profile.area_label ?? '',
    lat: profile.lat ?? BENGALURU_CENTRE.lat,
    lng: profile.lng ?? BENGALURU_CENTRE.lng,
    serviceRadiusKm: profile.service_radius_km ?? 10,
    vehicleType: profile.vehicle_type ?? 'two_wheeler',
    vehicleDetails: profile.vehicle_details ?? '',
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.areaLabel.trim().length < 2) {
      setError('Add the area you usually start from, for example "Indiranagar".');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const saved = await apiRequest<VolunteerProfile>('/pickups/volunteer/me', {
        method: 'PUT',
        body: JSON.stringify({ ...form, serviceRadiusKm: Number(form.serviceRadiusKm), vehicleDetails: form.vehicleDetails || undefined }),
      });
      onSaved(saved);
    } catch (err: any) {
      setError(err?.message || 'Could not save. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="card p-6 space-y-5" aria-labelledby="vol-profile-title">
      <div>
        <h2 id="vol-profile-title" className="text-xl font-bold">Where and how you help</h2>
        <p className="text-sm text-provecho-muted mt-1">
          We only offer you deliveries that start inside your area. Donors and receivers see your first name and vehicle so they
          can recognise you, never your phone number or home location.
        </p>
      </div>
      <div className="grid sm:grid-cols-2 gap-4">
        <label className="block space-y-1">
          <span className="font-semibold text-sm">Area you start from</span>
          <input
            className="field"
            value={form.areaLabel}
            maxLength={80}
            onChange={(e) => setForm({ ...form, areaLabel: e.target.value })}
            placeholder="For example: Indiranagar"
          />
        </label>
        <label className="block space-y-1">
          <span className="font-semibold text-sm">How far you&apos;ll travel to a pickup: {form.serviceRadiusKm} km</span>
          <input
            type="range"
            min={1}
            max={30}
            step={1}
            className="w-full accent-[rgb(var(--pv-primary))] h-11"
            value={form.serviceRadiusKm}
            onChange={(e) => setForm({ ...form, serviceRadiusKm: Number(e.target.value) })}
          />
        </label>
        <label className="block space-y-1">
          <span className="font-semibold text-sm">Vehicle</span>
          <select className="field" value={form.vehicleType} onChange={(e) => setForm({ ...form, vehicleType: e.target.value })}>
            {VEHICLE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </label>
        <label className="block space-y-1">
          <span className="font-semibold text-sm">Vehicle description (optional)</span>
          <input
            className="field"
            value={form.vehicleDetails}
            maxLength={120}
            onChange={(e) => setForm({ ...form, vehicleDetails: e.target.value })}
            placeholder="For example: blue scooter with a food box"
          />
        </label>
      </div>
      <div className="space-y-2">
        <p className="font-semibold text-sm">Drag the pin to roughly where you start (a nearby landmark is fine)</p>
        <LocationPicker lat={form.lat} lng={form.lng} onChange={({ lat, lng }) => setForm((f) => ({ ...f, lat, lng }))} />
      </div>
      {error && <FormAlert tone="error">{error}</FormAlert>}
      <button type="submit" className="btn-primary" disabled={saving}>
        {saving ? 'Saving…' : 'Save my details'}
      </button>
    </form>
  );
}

function CodeForm({ label, busy, onSubmit }: { label: string; busy: boolean; onSubmit: (code: string) => void }) {
  const [code, setCode] = useState('');
  const id = React.useId();
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(code);
      }}
    >
      <label className="block space-y-1" htmlFor={id}>
        <span className="font-semibold text-sm block">{label}</span>
        <input
          id={id}
          className="field !w-40 font-mono text-lg tracking-[0.3em]"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
          placeholder="••••••"
        />
      </label>
      <button type="submit" className="btn-primary !py-2.5" disabled={busy || code.length !== 6}>
        {busy && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />} Confirm
      </button>
    </form>
  );
}

export default function VolunteerDashboardPage() {
  const [profile, setProfile] = useState<VolunteerProfile | null>(null);
  const [tasks, setTasks] = useState<Tasks>(EMPTY_TASKS);
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [money, setMoney] = useState<{ waiting: number; recorded_paid: number; waiting_count: number } | null>(null);

  const load = useCallback(async () => {
    try {
      const [me, data] = await Promise.all([
        apiRequest<VolunteerProfile>('/pickups/volunteer/me'),
        apiRequest<Tasks>('/pickups/volunteer/tasks'),
      ]);
      setProfile(me);
      setTasks(data);
      apiRequest<any>('/pickups/volunteer/reimbursements').then(setMoney).catch(() => setMoney(null));
    } catch {
      setNotice('Sign in as a Volunteer to see and take delivery tasks.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const approved = profile?.verification_status === 'verified';
  const available = Boolean(profile?.is_available);

  const run = async (key: string, fn: () => Promise<unknown>, done?: string) => {
    setError(null);
    setSuccess(null);
    setBusy(key);
    try {
      await fn();
      if (done) setSuccess(done);
      await load();
    } catch (err: any) {
      setError(err?.message || 'That did not work. Please try again.');
    } finally {
      setBusy(null);
    }
  };

  const toggleAvailability = () =>
    run('availability', () =>
      apiRequest('/pickups/volunteer/availability', { method: 'PATCH', body: JSON.stringify({ isAvailable: !available }) }),
    );

  const post = (path: string, body?: unknown) =>
    apiRequest(path, { method: 'POST', body: JSON.stringify(body ?? {}) });

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold text-provecho-text">Volunteer Dashboard</h1>
            <p className="text-sm text-provecho-muted mt-1">
              Take surplus food from donors to verified shelters that can&apos;t collect it themselves.
            </p>
          </div>
          {approved && profile?.profile_ready && (
            <button
              type="button"
              onClick={toggleAvailability}
              aria-pressed={available}
              disabled={busy === 'availability'}
              className={`touch-target px-5 py-3 rounded-full font-bold text-sm transition ${
                available ? 'bg-provecho-primary text-white' : 'bg-white border border-emerald-200 text-provecho-muted'
              }`}
            >
              {available ? 'Available for deliveries' : 'Offline: not taking deliveries'}
            </button>
          )}
        </div>

        {notice && (
          <div role="status" className="p-4 rounded-2xl bg-provecho-light border border-emerald-200 text-provecho-primary text-sm">
            {notice}
          </div>
        )}

        {profile && profile.verification_status === 'pending' && (
          <FormAlert tone="info" title="Your volunteer account is waiting for approval">
            Our team checks every volunteer before they can collect food, to keep donors and receivers safe. You can fill in
            your area and vehicle now; delivery tasks will show here once you&apos;re approved.
          </FormAlert>
        )}
        {profile && ['rejected', 'suspended'].includes(profile.verification_status) && (
          <FormAlert tone="error" title="Your volunteer account isn't approved for pickups right now">
            {profile.rejection_reason ? `Reason: ${profile.rejection_reason}. ` : ''}
            Contact Provecho if you think this is a mistake.
          </FormAlert>
        )}
        {error && <FormAlert tone="error">{error}</FormAlert>}
        {success && <FormAlert tone="success">{success}</FormAlert>}

        {profile && (
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-4" aria-label="Your volunteering">
            <div className="card p-5">
              <p className="text-sm text-provecho-muted">Deliveries done</p>
              <p className="text-2xl font-extrabold">{tasks.totals.completed_tasks}</p>
            </div>
            <div className="card p-5">
              <p className="text-sm text-provecho-muted">Distance carried</p>
              <p className="text-2xl font-extrabold">{formatKm(tasks.totals.distance_km)}</p>
              <p className="text-xs text-provecho-muted">Straight-line, pickup to drop-off</p>
            </div>
            <div className="card p-5">
              <p className="text-sm text-provecho-muted">Your area</p>
              <p className="text-lg font-bold">{profile.area_label || 'Not set'}</p>
              {profile.profile_ready && <p className="text-xs text-provecho-muted">Up to {profile.service_radius_km} km away</p>}
            </div>
            <div className="card p-5">
              <p className="text-sm text-provecho-muted">Travel costs you can claim</p>
              <p className="text-2xl font-extrabold">{rupees(money?.waiting ?? 0)}</p>
              <p className="text-xs text-provecho-muted">
                {money && money.recorded_paid > 0 ? `${rupees(money.recorded_paid)} recorded as paid. ` : ''}
                Paid to you directly or from the fund, not through this site.
              </p>
            </div>
          </section>
        )}

        {profile && (!profile.profile_ready || editing) && (
          <ProfileForm
            profile={profile}
            onSaved={(p) => {
              setProfile(p);
              setEditing(false);
              setSuccess('Saved. We will show you deliveries that start in your area.');
              load();
            }}
          />
        )}
        {profile?.profile_ready && !editing && (
          <p className="text-sm text-provecho-muted">
            {VEHICLE_LABEL[profile.vehicle_type ?? ''] ?? 'Vehicle'}
            {profile.vehicle_details ? ` (${profile.vehicle_details})` : ''} • starting near {profile.area_label}.{' '}
            <button type="button" className="font-semibold text-provecho-primary hover:underline touch-target" onClick={() => setEditing(true)}>
              Change
            </button>
          </p>
        )}

        {/* Current deliveries */}
        {tasks.assigned.length > 0 && (
          <section className="space-y-4" aria-labelledby="mine-title">
            <h2 id="mine-title" className="text-xl font-bold flex items-center gap-2">
              <Truck className="w-5 h-5 text-provecho-primary" aria-hidden="true" /> Your deliveries
            </h2>
            {tasks.assigned.map((t) => (
              <article key={t.id} className="card p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-bold text-lg">
                      {t.food_title} ({t.requested_quantity} {t.quantity_unit})
                    </p>
                    <p className="text-sm text-provecho-muted">
                      {whoPays(t.cost_arrangement)}
                      {t.cost_arrangement && t.cost_arrangement !== 'volunteer' && t.est_fuel_cost > 0
                        ? `: you can claim about ${rupees(t.est_fuel_cost)} fuel after delivery (by motor vehicle)`
                        : ''}
                    </p>
                    <p className="text-sm text-provecho-muted">
                      About {formatKm(t.trip_km)} from pickup to drop-off
                      {t.safe_until ? ` • safe to eat until ${fmtTime(t.safe_until)}` : ''}
                    </p>
                  </div>
                  <span className="tag">
                    {t.status === 'volunteer_assigned'
                      ? 'Not started'
                      : t.status === 'en_route'
                        ? 'On the way to the donor'
                        : t.status === 'picked_up'
                          ? 'Food with you'
                          : 'On hold: problem reported'}
                  </span>
                </div>
                <div className="grid sm:grid-cols-2 gap-3 text-sm">
                  <div className={`rounded-2xl p-4 border ${t.status === 'picked_up' ? 'border-provecho-border opacity-70' : 'border-provecho-primary bg-provecho-light'}`}>
                    <p className="font-semibold flex items-center gap-1.5"><Store className="w-4 h-4" aria-hidden="true" /> 1. Pick up from {t.donor_name || 'the donor'}</p>
                    <p className="mt-1">{t.exact_pickup_address}</p>
                    {t.pickup_instructions && <p className="text-provecho-muted mt-1">{t.pickup_instructions}</p>}
                  </div>
                  <div className={`rounded-2xl p-4 border ${t.status === 'picked_up' ? 'border-provecho-primary bg-provecho-light' : 'border-provecho-border'}`}>
                    <p className="font-semibold flex items-center gap-1.5"><Building2 className="w-4 h-4" aria-hidden="true" /> 2. Drop off at {t.receiver_org_name}</p>
                    <p className="mt-1">{t.drop_address}</p>
                  </div>
                </div>

                {t.status === 'disputed' ? (
                  <FormAlert tone="info" title="This delivery is on hold">
                    A problem was reported{t.dispute_reason ? `: "${t.dispute_reason}"` : ''}. The Provecho team will be in touch.
                  </FormAlert>
                ) : (
                  <div className="flex flex-wrap items-end gap-4">
                    {t.status === 'volunteer_assigned' && (
                      <button
                        type="button"
                        className="btn-secondary !py-2.5"
                        disabled={busy === t.id}
                        onClick={() => run(t.id, () => post(`/pickups/${t.id}/start`), 'Have a safe trip. Ask the donor for their 6-digit pickup code.')}
                      >
                        <Navigation className="w-4 h-4" aria-hidden="true" /> I&apos;m on my way
                      </button>
                    )}
                    {['volunteer_assigned', 'en_route'].includes(t.status) && (
                      <CodeForm
                        label={`Donor's pickup code (${t.pickup_code_tries_left} tries left)`}
                        busy={busy === t.id}
                        onSubmit={(code) => run(t.id, () => post(`/pickups/${t.id}/confirm-pickup`, { code }), 'Collected. Now take it to the drop-off.')}
                      />
                    )}
                    {t.status === 'picked_up' && (
                      <CodeForm
                        label={`Receiver's delivery code (${t.delivery_code_tries_left} tries left)`}
                        busy={busy === t.id}
                        onSubmit={(code) => run(t.id, () => post(`/pickups/${t.id}/confirm-delivery`, { code }), 'Delivered. Thank you for helping!')}
                      />
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                  {['volunteer_assigned', 'en_route'].includes(t.status) && (
                    <button
                      type="button"
                      className="text-sm font-semibold text-provecho-muted hover:underline underline-offset-4 touch-target"
                      disabled={busy === t.id}
                      onClick={() => run(t.id, () => post(`/pickups/${t.id}/release`), "We've handed it back so another volunteer can take it.")}
                    >
                      I can&apos;t do this one any more
                    </button>
                  )}
                  {t.status !== 'disputed' && <ReportPickupProblem pickupId={t.id} onDone={load} />}
                  <Link
                    href={`/food/${t.listing_id}?report=1`}
                    className="inline-flex items-center text-sm font-semibold text-red-700 hover:underline underline-offset-4 touch-target"
                  >
                    Report a food safety issue
                  </Link>
                </div>
              </article>
            ))}
          </section>
        )}

        {/* Open tasks */}
        <section className="space-y-4" aria-labelledby="open-title">
          <h2 id="open-title" className="text-xl font-bold flex items-center gap-2">
            <MapPin className="w-5 h-5 text-provecho-primary" aria-hidden="true" /> Deliveries near you
          </h2>
          {!tasks.can_see_open_tasks ? (
            <p className="card p-5 text-sm text-provecho-muted">
              {!profile
                ? 'Sign in to see deliveries.'
                : !approved
                  ? 'Deliveries show here once your account is approved.'
                  : !profile.profile_ready
                    ? 'Save your area and vehicle above to see deliveries near you.'
                    : "You're offline. Switch to available to see deliveries."}
            </p>
          ) : tasks.available.length === 0 ? (
            <p className="card p-5 text-sm text-provecho-muted">
              No deliveries need a volunteer near {profile?.area_label} right now. We&apos;ll notify you when one comes up.
            </p>
          ) : (
            <ul className="space-y-3">
              {tasks.available.map((t) => (
                <li key={t.id} className="card p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="font-bold">
                      {t.food_title} ({t.requested_quantity} {t.quantity_unit})
                    </p>
                    <p className="text-sm flex items-center gap-1.5">
                      <Route className="w-4 h-4 text-provecho-primary" aria-hidden="true" />
                      <span>
                        {t.pickup_area} → {t.receiver_org_name} ({t.drop_area}), about {formatKm(t.trip_km)}
                      </span>
                    </p>
                    <p className="text-sm text-provecho-muted flex items-center gap-1.5">
                      <Clock className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {formatKm(t.distance_to_pickup_km)} from you • {timeLeft(t.safe_until)}
                      </span>
                    </p>
                    <p className="text-sm text-provecho-muted">
                      {whoPays(t.cost_arrangement)}
                      {t.cost_arrangement && t.cost_arrangement !== 'volunteer' && t.est_fuel_cost > 0 ? ` • fuel about ${rupees(t.est_fuel_cost)}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className="btn-secondary !py-2.5"
                      disabled={busy === t.id}
                      onClick={() => run(t.id, () => post(`/pickups/${t.id}/decline`))}
                    >
                      Not for me
                    </button>
                    <button
                      type="button"
                      className="btn-primary !py-2.5"
                      disabled={busy === t.id}
                      onClick={() =>
                        run(
                          t.id,
                          () => apiRequest(`/pickups/${t.id}/accept-task`, { method: 'PATCH' }),
                          'You have this delivery. The exact addresses are now shown under "Your deliveries".',
                        )
                      }
                    >
                      {busy === t.id && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />} Take this delivery
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <p className="text-xs text-provecho-muted">
            Exact addresses are shown only after you take a delivery. Distances are straight-line estimates; the road trip will be
            longer.
          </p>
        </section>

        {tasks.completed.length > 0 && (
          <section className="card p-6 space-y-3" aria-labelledby="done-title">
            <h2 id="done-title" className="text-xl font-bold flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-provecho-primary" aria-hidden="true" /> Past deliveries
            </h2>
            <ul className="divide-y divide-provecho-border text-sm">
              {tasks.completed.map((t) => (
                <li key={t.id} className="py-3 flex flex-wrap justify-between gap-2">
                  <span>
                    <strong>{t.food_title}</strong> • {t.pickup_area} → {t.drop_area}
                  </span>
                  <span className="text-provecho-muted">
                    {t.status === 'delivered' ? `${formatKm(t.trip_km)} • ${fmtTime(t.delivered_at)}` : 'Cancelled'}
                    {t.reimbursement_status === 'eligible' ? ` • ${rupees(t.reimbursement_amount)} to claim` : ''}
                    {t.reimbursement_status === 'paid_outside' ? ` • ${rupees(t.reimbursement_amount)} recorded paid` : ''}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
      <Footer />
    </div>
  );
}
