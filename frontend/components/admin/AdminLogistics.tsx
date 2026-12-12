'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Truck } from 'lucide-react';
import { apiRequest } from '@/services/api';
import { FormAlert } from '@/components/FormAlert';
import { VEHICLE_LABEL, deliveryStatusLabel, formatKm } from '@/lib/logistics';
import { useApp } from '@/components/AppContext';
import { localeFor, tr, trf } from '@/services/i18n-labels';

type Overview = {
  counts: Record<string, number>;
  pickups: any[];
  volunteers: any[];
};

const COUNT_TILES: { key: string; label: string }[] = [
  { key: 'awaiting_cost_agreement', label: 'Agreeing costs' },
  { key: 'awaiting_volunteer', label: 'Waiting for a volunteer' },
  { key: 'assigned', label: 'Volunteer assigned' },
  { key: 'in_transit', label: 'In transit' },
  { key: 'disputed', label: 'Problems to resolve' },
  { key: 'self_pickup_waiting', label: 'Waiting for self pickup' },
  { key: 'delivered_7d', label: 'Delivered (7 days)' },
];

function fmt(iso?: string | null, loc = 'en-IN') {
  return iso ? new Date(iso).toLocaleString(loc, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '–';
}

/**
 * Logistics dashboard (spec Part 7): every live pickup with its status,
 * approximate areas and distance, the approved volunteers, and the pickups
 * where someone reported a problem. Shows areas only, never exact addresses.
 */
export function AdminLogistics() {
  const { lang } = useApp();
  const T = (s: string) => tr(lang, s);
  const [data, setData] = useState<Overview | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await apiRequest<Overview>('/admin/logistics'));
    } catch (err: any) {
      setMsg({ tone: 'error', text: err?.message || T('Could not load logistics.') });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const resolve = async (id: string, outcome: 'resume' | 'delivered' | 'cancelled') => {
    const note = notes[id]?.trim();
    if (!note || note.length < 3) {
      setMsg({ tone: 'error', text: T('Add a short note saying what you found. Everyone involved will see it.') });
      return;
    }
    setBusy(id);
    setMsg(null);
    try {
      await apiRequest(`/admin/pickups/${id}/resolve`, { method: 'PATCH', body: JSON.stringify({ outcome, note }) });
      setMsg({
        tone: 'success',
        text:
          outcome === 'resume'
            ? T('The pickup carries on where it was.')
            : outcome === 'delivered'
              ? T('Marked as delivered.')
              : T('Pickup cancelled. Food still with the donor is offered again.'),
      });
      await load();
    } catch (err: any) {
      setMsg({ tone: 'error', text: err?.message || T('Could not save that.') });
    } finally {
      setBusy(null);
    }
  };

  const disputed = data?.pickups.filter((p) => p.status === 'disputed') ?? [];
  const others = data?.pickups.filter((p) => p.status !== 'disputed') ?? [];

  return (
    <section id="logistics" className="bg-white rounded-3xl border border-emerald-100 p-6 space-y-5" aria-labelledby="logistics-heading">
      <h2 id="logistics-heading" className="text-xl font-bold flex items-center gap-2">
        <Truck className="w-5 h-5 text-provecho-primary" aria-hidden="true" /> {T('Logistics')}
      </h2>
      {msg && <FormAlert tone={msg.tone}>{msg.text}</FormAlert>}

      {data && (
        <dl className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {COUNT_TILES.map((t) => (
            <div key={t.key} className={`rounded-2xl border p-4 ${t.key === 'disputed' && data.counts[t.key] > 0 ? 'border-amber-300 bg-amber-50' : 'border-provecho-border'}`}>
              <dt className="text-sm text-provecho-muted">{T(t.label)}</dt>
              <dd className="text-2xl font-extrabold">{data.counts[t.key] ?? 0}</dd>
            </div>
          ))}
        </dl>
      )}

      {disputed.length > 0 && (
        <div className="space-y-3">
          <h3 className="font-bold">{T('Problems reported')}</h3>
          <ul className="space-y-3">
            {disputed.map((p) => (
              <li key={p.id} className="rounded-2xl border border-amber-200 bg-amber-50 p-4 space-y-3">
                <div>
                  <p className="font-semibold">
                    {p.food_title}: {p.pickup_area} → {p.receiver_org_name} ({p.drop_area})
                  </p>
                  <p className="text-sm">&ldquo;{p.dispute_reason}&rdquo;</p>
                  <p className="text-xs text-provecho-muted">
                    {trf(lang, 'Reported {when} • was “{status}”', { when: fmt(p.disputed_at, localeFor(lang)), status: T(deliveryStatusLabel('accepted', p.status_before_dispute, p.delivery_mode)) })}
                    {p.volunteer_name ? ` • ${trf(lang, 'volunteer {name}', { name: p.volunteer_name })}` : ''}
                  </p>
                </div>
                <label className="block space-y-1">
                  <span className="text-sm font-semibold">{T('Note to everyone involved')}</span>
                  <input
                    className="field"
                    maxLength={1000}
                    value={notes[p.id] ?? ''}
                    onChange={(e) => setNotes((n) => ({ ...n, [p.id]: e.target.value }))}
                    placeholder={T('What you found and what happens next')}
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="btn-secondary !py-2" disabled={busy === p.id} onClick={() => resolve(p.id, 'resume')}>
                    {T('Carry on')}
                  </button>
                  <button type="button" className="btn-secondary !py-2" disabled={busy === p.id} onClick={() => resolve(p.id, 'delivered')}>
                    {T('Mark delivered')}
                  </button>
                  <button
                    type="button"
                    className="btn-secondary !py-2 !text-red-700 !border-red-300"
                    disabled={busy === p.id}
                    onClick={() => resolve(p.id, 'cancelled')}
                  >
                    {T('Cancel pickup')}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="space-y-2">
        <h3 className="font-bold">{T('Live and recent pickups')}</h3>
        {data && others.length === 0 ? (
          <p className="text-sm text-provecho-muted">{T('No pickups in the last two days.')}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-provecho-muted">
                <tr>
                  <th scope="col" className="py-2 pr-3 font-semibold">{T('Food')}</th>
                  <th scope="col" className="py-2 pr-3 font-semibold">{T('From → to')}</th>
                  <th scope="col" className="py-2 pr-3 font-semibold">{T('How')}</th>
                  <th scope="col" className="py-2 pr-3 font-semibold">{T('Status')}</th>
                  <th scope="col" className="py-2 pr-3 font-semibold">{T('Distance • cost')}</th>
                  <th scope="col" className="py-2 font-semibold">{T('Safe until')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-100">
                {others.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2 pr-3">{p.food_title}</td>
                    <td className="py-2 pr-3">
                      {p.pickup_area} → {p.receiver_org_name} ({p.drop_area})
                    </td>
                    <td className="py-2 pr-3">{p.delivery_mode === 'volunteer' ? (p.volunteer_name ? trf(lang, 'Volunteer: {name}', { name: p.volunteer_name }) : T('Volunteer')) : T('Self pickup')}</td>
                    <td className="py-2 pr-3">{T(deliveryStatusLabel(p.status === 'delivered' ? 'completed' : 'accepted', p.status, p.delivery_mode, p.cost_ready))}</td>
                    <td className="py-2 pr-3">{formatKm(p.trip_km)}{p.delivery_mode === 'volunteer' && p.est_total_cost > 0 ? ` • ₹${Math.round(p.est_total_cost)}` : ''}</td>
                    <td className="py-2">{fmt(p.safe_until, localeFor(lang))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="space-y-2">
        <h3 className="font-bold">{T('Approved volunteers')}</h3>
        {data && data.volunteers.length === 0 ? (
          <p className="text-sm text-provecho-muted">{T('No approved volunteers yet.')}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-provecho-muted">
                <tr>
                  <th scope="col" className="py-2 pr-3 font-semibold">{T('Name')}</th>
                  <th scope="col" className="py-2 pr-3 font-semibold">{T('Area')}</th>
                  <th scope="col" className="py-2 pr-3 font-semibold">{T('Vehicle')}</th>
                  <th scope="col" className="py-2 pr-3 font-semibold">{T('Now')}</th>
                  <th scope="col" className="py-2 font-semibold">{T('Done')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-100">
                {data?.volunteers.map((v) => (
                  <tr key={v.user_id}>
                    <td className="py-2 pr-3">{v.full_name}</td>
                    <td className="py-2 pr-3">{v.area_label ? `${v.area_label} (${v.service_radius_km} km)` : T('Not set')}</td>
                    <td className="py-2 pr-3">{VEHICLE_LABEL[v.vehicle_type] ? T(VEHICLE_LABEL[v.vehicle_type]) : v.vehicle_type}</td>
                    <td className="py-2 pr-3">
                      {v.active_tasks > 0 ? trf(lang, '{n} active', { n: v.active_tasks }) : v.is_available ? T('Available') : T('Offline')}
                    </td>
                    <td className="py-2">
                      {v.completed_tasks_count} • {formatKm(v.total_distance_km)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
