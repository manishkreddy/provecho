'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Truck, CheckCircle2, MapPin, Hourglass, Loader2 } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { FormAlert } from '@/components/FormAlert';
import { apiRequest } from '@/services/api';

type VolunteerProfile = {
  verification_status: 'pending' | 'verified' | 'rejected' | 'suspended';
  rejection_reason?: string | null;
  is_available?: boolean;
};

const FINISHED = ['delivered', 'no_show', 'cancelled'];

export default function VolunteerDashboardPage() {
  const [tasks, setTasks] = useState<any[]>([]);
  const [profile, setProfile] = useState<VolunteerProfile | null>(null);
  const [available, setAvailable] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const loadTasks = async () => {
    try {
      const [me, data] = await Promise.all([
        apiRequest<VolunteerProfile>('/pickups/volunteer/me'),
        apiRequest<any[]>('/pickups/volunteer/tasks'),
      ]);
      setProfile(me);
      if (typeof me.is_available === 'boolean') setAvailable(me.is_available);
      setTasks(data);
    } catch {
      setNotice('Sign in as a Volunteer to accept and update live pickup tasks.');
    }
  };

  useEffect(() => {
    loadTasks();
  }, []);

  const approved = profile?.verification_status === 'verified';

  const toggleAvailability = async () => {
    const next = !available;
    setAvailable(next);
    try {
      await apiRequest('/pickups/volunteer/availability', {
        method: 'PATCH',
        body: JSON.stringify({ isAvailable: next }),
      });
    } catch {
      // Ignore if unauthenticated preview
    }
  };

  const run = async (pickupId: string, fn: () => Promise<unknown>) => {
    setError(null);
    setBusy(pickupId);
    try {
      await fn();
      await loadTasks();
    } catch (err: any) {
      setError(err?.message || 'That did not work. Please try again.');
    } finally {
      setBusy(null);
    }
  };

  const acceptTask = (pickupId: string) =>
    run(pickupId, () => apiRequest(`/pickups/${pickupId}/accept-task`, { method: 'PATCH' }));

  const updateTaskStatus = (pickupId: string, status: string) =>
    run(pickupId, () =>
      apiRequest(`/pickups/${pickupId}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
    );

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold text-provecho-text">Volunteer Dashboard</h1>
            <p className="text-sm text-provecho-muted mt-1">
              Help transport surplus food from donors to verified shelters when direct collection is not available.
            </p>
          </div>
          {approved && (
            <button
              type="button"
              onClick={toggleAvailability}
              aria-pressed={available}
              className={`touch-target px-5 py-3 rounded-full font-bold text-sm transition ${
                available
                  ? 'bg-provecho-primary text-white'
                  : 'bg-white border border-emerald-200 text-provecho-muted'
              }`}
            >
              {available ? 'Status: Available for Pickups' : 'Status: Currently Offline'}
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
            <span className="inline-flex items-center gap-1.5">
              <Hourglass className="w-4 h-4" aria-hidden="true" />
              Our team checks every volunteer before they can collect food, to keep donors and receivers safe.
            </span>{' '}
            You&apos;ll get a notification once you&apos;re approved, and pickup tasks will then show here.
          </FormAlert>
        )}
        {profile && ['rejected', 'suspended'].includes(profile.verification_status) && (
          <FormAlert tone="error" title="Your volunteer account isn't approved for pickups right now">
            {profile.rejection_reason ? `Reason: ${profile.rejection_reason}. ` : ''}
            Contact Provecho if you think this is a mistake.
          </FormAlert>
        )}
        {error && <FormAlert tone="error">{error}</FormAlert>}

        <section className="bg-white rounded-3xl border border-emerald-100 p-6 space-y-4">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Truck className="w-5 h-5 text-provecho-primary" aria-hidden="true" />
            <span>Pickup Assignments</span>
          </h2>
          {tasks.length === 0 ? (
            <p className="text-sm text-provecho-muted py-4">No pickup tasks right now.</p>
          ) : (
            <div className="space-y-4">
              {tasks.map((task) => {
                const finished = FINISHED.includes(task.status);
                return (
                  <div key={task.id} className="p-4 rounded-2xl bg-provecho-bg border border-emerald-100 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="space-y-1">
                        <p className="font-bold">
                          {task.food_title} ({task.requested_quantity} {task.quantity_unit})
                        </p>
                        <p className="text-sm text-provecho-muted flex items-center gap-1.5">
                          <MapPin className="w-4 h-4 text-provecho-primary" aria-hidden="true" />
                          <span>From {task.approximate_area} → {task.receiver_org_name} ({task.drop_area})</span>
                        </p>
                        {task.is_mine && task.exact_pickup_address && !finished && (
                          <p className="text-sm">
                            <strong>Pickup address:</strong> {task.exact_pickup_address}
                            {task.pickup_instructions ? ` — ${task.pickup_instructions}` : ''}
                          </p>
                        )}
                        <span className="tag capitalize">{String(task.status).replace(/_/g, ' ')}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {!task.is_mine ? (
                          <button
                            type="button"
                            onClick={() => acceptTask(task.id)}
                            disabled={busy === task.id}
                            className="touch-target px-4 py-2 rounded-xl bg-provecho-primary text-white text-sm font-semibold flex items-center gap-1.5"
                          >
                            {busy === task.id && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                            Take this pickup
                          </button>
                        ) : !finished ? (
                          <>
                            {task.status !== 'picked_up' && (
                              <button
                                type="button"
                                onClick={() => updateTaskStatus(task.id, 'picked_up')}
                                disabled={busy === task.id}
                                className="touch-target px-4 py-2 rounded-xl border border-provecho-primary text-provecho-primary text-sm font-semibold"
                              >
                                Mark Picked Up
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => updateTaskStatus(task.id, 'delivered')}
                              disabled={busy === task.id}
                              className="touch-target px-4 py-2 rounded-xl bg-provecho-primary text-white text-sm font-semibold flex items-center gap-1.5"
                            >
                              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                              <span>Mark Delivered</span>
                            </button>
                          </>
                        ) : null}
                      </div>
                    </div>
                    {task.is_mine && (
                      <Link
                        href={`/food/${task.listing_id}?report=1`}
                        className="inline-flex text-sm font-semibold text-red-700 hover:underline underline-offset-4 touch-target"
                      >
                        Report a food safety issue with this food
                      </Link>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>
      <Footer />
    </div>
  );
}
