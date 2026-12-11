'use client';

import React, { useEffect, useState } from 'react';
import { Truck, CheckCircle2, MapPin } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { apiRequest } from '@/services/api';

export default function VolunteerDashboardPage() {
  const [tasks, setTasks] = useState<any[]>([]);
  const [available, setAvailable] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  const loadTasks = async () => {
    try {
      const data = await apiRequest<any[]>('/pickups/volunteer/tasks');
      setTasks(data);
    } catch {
      setNotice('Sign in as a Volunteer to accept and update live pickup tasks.');
    }
  };

  useEffect(() => {
    loadTasks();
  }, []);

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

  const updateTaskStatus = async (pickupId: string, status: string) => {
    await apiRequest(`/pickups/${pickupId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    loadTasks();
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold text-provecho-text">Volunteer Dashboard</h1>
            <p className="text-sm text-provecho-muted mt-1">
              Help transport surplus food from donors to verified shelters when direct collection is not available.
            </p>
          </div>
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
        </div>

        {notice && (
          <div role="status" className="p-4 rounded-2xl bg-provecho-light border border-emerald-200 text-provecho-primary text-sm">
            {notice}
          </div>
        )}

        <section className="bg-white rounded-3xl border border-emerald-100 p-6 space-y-4">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Truck className="w-5 h-5 text-provecho-primary" aria-hidden="true" />
            <span>Pickup Assignments</span>
          </h2>
          {tasks.length === 0 ? (
            <p className="text-sm text-provecho-muted py-4">No pickup tasks assigned right now.</p>
          ) : (
            <div className="space-y-4">
              {tasks.map((task) => (
                <div key={task.id} className="p-4 rounded-2xl bg-provecho-bg border border-emerald-100 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="font-bold">{task.food_title} ({task.requested_quantity} {task.quantity_unit})</p>
                    <p className="text-sm text-provecho-muted flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-provecho-primary" aria-hidden="true" />
                      <span>From {task.approximate_area} → {task.receiver_org_name} ({task.drop_area})</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => updateTaskStatus(task.id, 'picked_up')}
                      className="touch-target px-4 py-2 rounded-xl border border-provecho-primary text-provecho-primary text-sm font-semibold"
                    >
                      Mark Picked Up
                    </button>
                    <button
                      type="button"
                      onClick={() => updateTaskStatus(task.id, 'delivered')}
                      className="touch-target px-4 py-2 rounded-xl bg-provecho-primary text-white text-sm font-semibold flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      <span>Mark Delivered</span>
                    </button>
                  </div>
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
