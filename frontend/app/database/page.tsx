'use client';

import React, { useEffect, useState } from 'react';
import { Database, HardDrive, Server, ShieldCheck, CheckCircle2, AlertCircle, MapPin } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { apiRequest } from '@/services/api';

const SCHEMA_TABLES = [
  { name: 'users', purpose: 'Platform accounts mapped to Supabase Auth UUIDs, roles, and language preferences', spatial: false },
  { name: 'organizations', purpose: 'Donor & Receiver organizations, verification status, and protected exact addresses', spatial: true },
  { name: 'donor_profiles', purpose: 'Donor type, default pickup area, and donation impact counters', spatial: true },
  { name: 'receiver_profiles', purpose: 'Daily portion capacity, pickup radius, dietary rules, and fairness timestamp', spatial: false },
  { name: 'volunteers', purpose: 'Volunteer availability, vehicle type, and service radius', spatial: true },
  { name: 'food_categories', purpose: 'Multilingual food categories (English, Kannada, Hindi)', spatial: false },
  { name: 'food_listings', purpose: 'Surplus food items, available/reserved/collected quantities, and safe-to-eat deadlines', spatial: true },
  { name: 'food_safety_details', purpose: 'Storage method, temperature, allergens, and donor safety confirmation', spatial: false },
  { name: 'claims', purpose: 'Receiver food requests with idempotency keys and claim status lifecycle', spatial: false },
  { name: 'inventory_reservations', purpose: 'Atomic row-locked portion reservations with automatic expiry', spatial: false },
  { name: 'pickups', purpose: 'Direct collection and volunteer delivery tracking timestamps', spatial: false },
  { name: 'notifications', purpose: 'In-app notification centre messages persisted in PostgreSQL', spatial: false },
  { name: 'notification_preferences', purpose: 'User alert preferences and optional FCM browser push tokens', spatial: false },
  { name: 'ratings', purpose: 'Receiver reviews of donors: seven 1–5 scores, overall average, moderation status', spatial: false },
  { name: 'review_disputes', purpose: 'Donor disputes of reviews and the admin decision', spatial: false },
  { name: 'reports', purpose: 'Food safety or suspicious listing reports for admin moderation', spatial: false },
  { name: 'listing_events', purpose: 'Immutable status history and outbox events for background workers', spatial: false },
  { name: 'event_notices', purpose: 'Scheduled surplus food notices for weddings, conferences, and campus events', spatial: false },
  { name: 'audit_logs', purpose: 'Protected administrative actions and verification audit trail', spatial: false },
];

export default function DatabaseExplorerPage() {
  const [liveStatus, setLiveStatus] = useState<'checking' | 'connected' | 'offline'>('checking');
  const [liveTables, setLiveTables] = useState<Record<string, number>>({});

  const [countsVisible, setCountsVisible] = useState(false);

  useEffect(() => {
    // The API health check is public; row counts are admin-only, so others just see "Admin only".
    apiRequest('/health')
      .then(() => setLiveStatus('connected'))
      .catch(() => setLiveStatus('offline'));
    apiRequest<{ engine: string; tables: { table_name: string; estimated_rows: number }[] }>('/analytics/schema-info')
      .then((res) => {
        const counts: Record<string, number> = {};
        (res.tables || []).forEach((t) => {
          counts[t.table_name] = Number(t.estimated_rows || 0);
        });
        setLiveTables(counts);
        setCountsVisible(true);
      })
      .catch(() => setCountsVisible(false));
  }, []);

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold text-provecho-text flex items-center gap-2.5">
              <Database className="w-8 h-8 text-provecho-primary" aria-hidden="true" />
              <span>Data Storage & Database Architecture</span>
            </h1>
            <p className="text-sm text-provecho-muted mt-1">
              Transparent overview of where Provecho stores data, how addresses are protected, and all 18 PostgreSQL + PostGIS tables.
            </p>
          </div>

          <div
            className={`px-4 py-2 rounded-full text-xs font-bold flex items-center gap-2 border ${
              liveStatus === 'connected'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}
          >
            {liveStatus === 'connected' ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                <span>Live PostgreSQL + PostGIS Connected</span>
              </>
            ) : (
              <>
                <AlertCircle className="w-4 h-4 text-amber-700" aria-hidden="true" />
                <span>Demo Mode (Backend / PostgreSQL Not Connected Yet)</span>
              </>
            )}
          </div>
        </div>

        {/* Storage Layers */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="bg-white rounded-2xl p-6 border border-emerald-100 space-y-2">
            <div className="w-10 h-10 rounded-xl bg-provecho-light text-provecho-primary flex items-center justify-center">
              <Database className="w-5 h-5" aria-hidden="true" />
            </div>
            <h2 className="font-bold text-lg">Primary Database</h2>
            <p className="text-sm text-provecho-muted">
              <strong>Supabase Managed PostgreSQL + PostGIS</strong> stores users, organizations, food listings, atomic claims, pickups, notifications, and audit logs.
            </p>
          </div>

          <div className="bg-white rounded-2xl p-6 border border-emerald-100 space-y-2">
            <div className="w-10 h-10 rounded-xl bg-provecho-light text-provecho-primary flex items-center justify-center">
              <HardDrive className="w-5 h-5" aria-hidden="true" />
            </div>
            <h2 className="font-bold text-lg">File & Media Storage</h2>
            <p className="text-sm text-provecho-muted">
              <strong>Supabase Storage</strong> buckets hold food donation photographs (<code>food-images</code>) and private NGO verification documents (<code>verification-docs</code>).
            </p>
          </div>

          <div className="bg-white rounded-2xl p-6 border border-emerald-100 space-y-2">
            <div className="w-10 h-10 rounded-xl bg-provecho-light text-provecho-primary flex items-center justify-center">
              <Server className="w-5 h-5" aria-hidden="true" />
            </div>
            <h2 className="font-bold text-lg">Background Job Queue</h2>
            <p className="text-sm text-provecho-muted">
              <strong>Redis + BullMQ</strong> runs server-side workers for food expiry checks, reservation timeouts, no-show handling, and notification retries.
            </p>
          </div>
        </section>

        {/* Privacy & Security Note */}
        <section className="bg-provecho-light/70 border border-emerald-200 rounded-2xl p-5 flex items-start gap-3">
          <ShieldCheck className="w-6 h-6 text-provecho-primary shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-sm text-provecho-text">
            <p className="font-bold">How Private Data Is Protected</p>
            <p className="text-provecho-muted mt-0.5">
              Exact pickup addresses are stored in <code>food_listings.exact_pickup_address</code> and <code>organizations.exact_address</code> and are omitted from public search queries until a receiver&apos;s claim is authorized.
            </p>
          </div>
        </section>

        {/* 18 Tables Explorer */}
        <section className="bg-white rounded-3xl border border-emerald-100 p-6 space-y-4">
          <h2 className="text-xl font-bold">PostgreSQL Schema (18 Core Tables)</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-emerald-100 text-xs uppercase text-provecho-muted">
                  <th className="py-2.5 pr-4">Table Name</th>
                  <th className="py-2.5 pr-4">Geospatial (PostGIS)</th>
                  <th className="py-2.5 pr-4">Live Row Estimate</th>
                  <th className="py-2.5">Purpose</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-50">
                {SCHEMA_TABLES.map((tbl) => (
                  <tr key={tbl.name}>
                    <td className="py-3 pr-4 font-mono font-semibold text-provecho-primary">{tbl.name}</td>
                    <td className="py-3 pr-4">
                      {tbl.spatial ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-semibold">
                          <MapPin className="w-3 h-3" aria-hidden="true" />
                          GIST Index
                        </span>
                      ) : (
                        <span className="text-xs text-provecho-muted">—</span>
                      )}
                    </td>
                    <td className="py-3 pr-4 font-medium">
                      {countsVisible ? liveTables[tbl.name] ?? 0 : liveStatus === 'connected' ? 'Admin only' : 'Demo / Offline'}
                    </td>
                    <td className="py-3 text-provecho-muted">{tbl.purpose}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
