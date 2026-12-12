'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { IndianRupee } from 'lucide-react';
import { apiRequest } from '@/services/api';
import { FormAlert } from '@/components/FormAlert';
import { COST_ARRANGEMENT_LABEL, rupees } from '@/lib/costs';

function fmt(iso?: string | null) {
  return iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '–';
}

const ENTRY_LABEL: Record<string, string> = {
  contribution: 'Contribution',
  allocation: 'Set aside',
  release: 'Returned',
  payout: 'Paid out',
};

/**
 * Admin: cost settings, packaging prices, requests for fund or Provecho
 * support, volunteer travel costs to pay, and the delivery fund ledger.
 * Nothing here moves money; it records what happened outside the site.
 */
export function AdminCosts() {
  const [settings, setSettings] = useState<any>(null);
  const [items, setItems] = useState<any[]>([]);
  const [queue, setQueue] = useState<{ approvals: any[]; reimbursements: any[] } | null>(null);
  const [fund, setFund] = useState<any>(null);
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [newItem, setNewItem] = useState({ name: '', unitCost: '' });
  const [contribution, setContribution] = useState({ amount: '', sponsorName: '', note: '' });

  const load = useCallback(async () => {
    try {
      const [s, i, q, f] = await Promise.all([
        apiRequest<any>('/costs/settings'),
        apiRequest<any[]>('/admin/packaging-items'),
        apiRequest<any>('/admin/costs/queue'),
        apiRequest<any>('/admin/fund'),
      ]);
      setSettings(s);
      setItems(i);
      setQueue(q);
      setFund(f);
    } catch (err: any) {
      setMsg({ tone: 'error', text: err?.message || 'Could not load costs.' });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (key: string, fn: () => Promise<unknown>, ok: string) => {
    setBusy(key);
    setMsg(null);
    try {
      await fn();
      setMsg({ tone: 'success', text: ok });
      await load();
    } catch (err: any) {
      setMsg({ tone: 'error', text: err?.message || 'Could not save that.' });
    } finally {
      setBusy(null);
    }
  };

  const saveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    run(
      'settings',
      () =>
        apiRequest('/admin/costs/settings', {
          method: 'PUT',
          body: JSON.stringify({
            fuelPricePerLitre: Number(settings.fuel_price_per_litre),
            mileageTwoWheeler: Number(settings.mileage_two_wheeler),
            mileageCar: Number(settings.mileage_car),
            mileageVan: Number(settings.mileage_van),
            roadDistanceFactor: Number(settings.road_distance_factor),
            roundTrip: Boolean(settings.round_trip),
          }),
        }),
      'Saved. Deliveries whose costs are not settled yet use the new figures.',
    );
  };

  const num = (key: string, label: string, step = '0.1') => (
    <label className="block space-y-1">
      <span className="text-sm font-semibold">{label}</span>
      <input
        type="number"
        step={step}
        className="field"
        value={settings?.[key] ?? ''}
        onChange={(e) => setSettings((s: any) => ({ ...s, [key]: e.target.value }))}
      />
    </label>
  );

  return (
    <section id="costs" className="bg-white rounded-3xl border border-emerald-100 p-6 space-y-6" aria-labelledby="costs-heading">
      <h2 id="costs-heading" className="text-xl font-bold flex items-center gap-2">
        <IndianRupee className="w-5 h-5 text-provecho-primary" aria-hidden="true" /> Costs and delivery fund
      </h2>
      <p className="text-sm text-provecho-muted">
        No money moves through Provecho. Record contributions and payments made outside the site so the public books stay accurate.
      </p>
      {msg && <FormAlert tone={msg.tone}>{msg.text}</FormAlert>}

      {queue && queue.approvals.length > 0 && (
        <div className="space-y-2">
          <h3 className="font-bold">Support requests</h3>
          <ul className="space-y-2">
            {queue.approvals.map((a) => (
              <li key={a.id} className="rounded-2xl border border-amber-200 bg-amber-50 p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="text-sm">
                  <p className="font-semibold">
                    {a.food_title}: {a.pickup_area} → {a.receiver_org_name}
                  </p>
                  <p>
                    {COST_ARRANGEMENT_LABEL[a.cost_arrangement]} • {rupees(a.total)} ({rupees(a.fuel_cost)} fuel for ~{a.route_km} km,{' '}
                    {rupees(a.packaging_cost)} packaging) • safe until {fmt(a.safe_until)}
                  </p>
                </div>
                <button
                  type="button"
                  className="btn-primary !py-2"
                  disabled={busy === a.id}
                  onClick={() => run(a.id, () => apiRequest(`/admin/pickups/${a.id}/approve-funding`, { method: 'POST', body: '{}' }), 'Approved. Volunteers nearby are being asked.')}
                >
                  Approve {rupees(a.total)}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {queue && queue.reimbursements.length > 0 && (
        <div className="space-y-2">
          <h3 className="font-bold">Volunteer travel costs to pay</h3>
          <ul className="space-y-2">
            {queue.reimbursements.map((r) => (
              <li key={r.id} className="rounded-2xl border border-provecho-border p-4 space-y-2 text-sm">
                <p>
                  <strong>{r.volunteer_name}</strong>: {rupees(r.amount)} for {r.food_title} ({COST_ARRANGEMENT_LABEL[r.cost_arrangement]}), delivered {fmt(r.delivered_at)}
                </p>
                <div className="flex flex-wrap gap-2 items-end">
                  <label className="flex-1 min-w-[14rem] space-y-1">
                    <span className="font-semibold">How it was paid</span>
                    <input
                      className="field"
                      maxLength={500}
                      value={notes[r.id] ?? ''}
                      placeholder="For example: UPI from the fund account, 12 Dec"
                      onChange={(e) => setNotes((n) => ({ ...n, [r.id]: e.target.value }))}
                    />
                  </label>
                  <button
                    type="button"
                    className="btn-secondary !py-2"
                    disabled={busy === r.id || (notes[r.id]?.trim().length ?? 0) < 3}
                    onClick={() =>
                      run(
                        r.id,
                        () => apiRequest(`/admin/pickups/${r.id}/reimbursement-paid`, { method: 'POST', body: JSON.stringify({ note: notes[r.id].trim() }) }),
                        'Recorded as paid.',
                      )
                    }
                  >
                    Record as paid
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {fund && (
        <div className="space-y-3">
          <h3 className="font-bold">Community delivery fund</h3>
          <dl className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
            {[
              ['Contributed', fund.contributions],
              ['Available', fund.available],
              ['Set aside', fund.reserved],
              ['Paid out', fund.paid_out],
            ].map(([l, v]) => (
              <div key={l} className="rounded-2xl border border-provecho-border p-3">
                <dt className="text-provecho-muted">{l}</dt>
                <dd className="text-xl font-extrabold">{rupees(v)}</dd>
              </div>
            ))}
          </dl>
          <form
            className="grid sm:grid-cols-[8rem_1fr_1fr_auto] gap-2 items-end"
            onSubmit={(e) => {
              e.preventDefault();
              run(
                'contribution',
                async () => {
                  await apiRequest('/admin/fund/contributions', {
                    method: 'POST',
                    body: JSON.stringify({
                      amount: Number(contribution.amount),
                      sponsorName: contribution.sponsorName || undefined,
                      note: contribution.note || undefined,
                    }),
                  });
                  setContribution({ amount: '', sponsorName: '', note: '' });
                },
                'Contribution recorded.',
              );
            }}
          >
            <label className="space-y-1 text-sm">
              <span className="font-semibold">Amount (₹)</span>
              <input type="number" min={1} step="0.01" className="field" value={contribution.amount} onChange={(e) => setContribution((c) => ({ ...c, amount: e.target.value }))} />
            </label>
            <label className="space-y-1 text-sm">
              <span className="font-semibold">Public name (only if they agreed)</span>
              <input className="field" maxLength={80} value={contribution.sponsorName} placeholder="Blank = Anonymous" onChange={(e) => setContribution((c) => ({ ...c, sponsorName: e.target.value }))} />
            </label>
            <label className="space-y-1 text-sm">
              <span className="font-semibold">Internal note</span>
              <input className="field" maxLength={500} value={contribution.note} placeholder="How it was received" onChange={(e) => setContribution((c) => ({ ...c, note: e.target.value }))} />
            </label>
            <button type="submit" className="btn-primary !py-2.5" disabled={busy === 'contribution' || !(Number(contribution.amount) >= 1)}>
              Record
            </button>
          </form>
          {fund.entries.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-provecho-muted">
                  <tr>
                    <th scope="col" className="py-2 pr-3 font-semibold">When</th>
                    <th scope="col" className="py-2 pr-3 font-semibold">Type</th>
                    <th scope="col" className="py-2 pr-3 font-semibold">Amount</th>
                    <th scope="col" className="py-2 pr-3 font-semibold">Details</th>
                    <th scope="col" className="py-2 font-semibold">Recorded by</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-100">
                  {fund.entries.map((e: any) => (
                    <tr key={e.id}>
                      <td className="py-2 pr-3">{fmt(e.created_at)}</td>
                      <td className="py-2 pr-3">{ENTRY_LABEL[e.entry_type] ?? e.entry_type}</td>
                      <td className="py-2 pr-3">{rupees(e.amount)}</td>
                      <td className="py-2 pr-3">{[e.sponsor_name, e.food_title, e.note].filter(Boolean).join(' • ') || '–'}</td>
                      <td className="py-2">{e.recorded_by_name ?? 'Automatic'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {settings && (
        <form onSubmit={saveSettings} className="space-y-3">
          <h3 className="font-bold">Estimate settings</h3>
          <div className="grid sm:grid-cols-3 gap-3">
            {num('fuel_price_per_litre', 'Fuel price (₹ per litre)', '0.01')}
            {num('mileage_two_wheeler', 'Two-wheeler mileage (km/l)')}
            {num('mileage_car', 'Car mileage (km/l)')}
            {num('mileage_van', 'Van mileage (km/l)')}
            {num('road_distance_factor', 'Road distance ÷ straight line', '0.05')}
            <label className="flex items-center gap-2 text-sm font-semibold pt-6">
              <input type="checkbox" checked={Boolean(settings.round_trip)} onChange={(e) => setSettings((s: any) => ({ ...s, round_trip: e.target.checked }))} className="w-5 h-5 accent-[rgb(var(--pv-primary))]" />
              Count the trip back
            </label>
          </div>
          <p className="text-xs text-provecho-muted">
            {settings.routing_provider
              ? 'Pickup estimates use real road distances from the routing service. The factor above is only used when the service can\'t be reached.'
              : 'No routing service is set up, so road distance is straight-line distance × the factor above.'}
          </p>
          <p className="text-xs text-provecho-muted">Fuel price last changed {fmt(settings.fuel_price_updated_at)}.</p>
          <button type="submit" className="btn-primary !py-2" disabled={busy === 'settings'}>Save settings</button>
        </form>
      )}

      <div className="space-y-2">
        <h3 className="font-bold">Packaging prices</h3>
        <ul className="divide-y divide-emerald-100 text-sm">
          {items.map((it) => (
            <li key={it.id} className="py-2 flex flex-wrap items-center gap-2">
              <span className={`flex-1 min-w-[12rem] ${it.is_active ? '' : 'line-through text-provecho-muted'}`}>{it.name}</span>
              <input
                type="number"
                step="0.5"
                min={0}
                aria-label={`Price of ${it.name}`}
                className="field !w-28"
                value={it.unit_cost}
                onChange={(e) => setItems((xs) => xs.map((x) => (x.id === it.id ? { ...x, unit_cost: e.target.value } : x)))}
              />
              <button
                type="button"
                className="btn-secondary !py-2"
                disabled={busy === it.id}
                onClick={() =>
                  run(it.id, () => apiRequest(`/admin/packaging-items/${it.id}`, { method: 'PATCH', body: JSON.stringify({ name: it.name, unitCost: Number(it.unit_cost) }) }), 'Price saved.')
                }
              >
                Save
              </button>
              <button
                type="button"
                className="text-sm font-semibold text-provecho-muted hover:underline touch-target"
                disabled={busy === it.id}
                onClick={() =>
                  run(
                    it.id,
                    () => apiRequest(`/admin/packaging-items/${it.id}`, { method: 'PATCH', body: JSON.stringify({ name: it.name, unitCost: Number(it.unit_cost), isActive: !it.is_active }) }),
                    it.is_active ? 'Hidden from donors.' : 'Shown to donors again.',
                  )
                }
              >
                {it.is_active ? 'Hide' : 'Show'}
              </button>
            </li>
          ))}
        </ul>
        <form
          className="flex flex-wrap gap-2 items-end"
          onSubmit={(e) => {
            e.preventDefault();
            run(
              'new-item',
              async () => {
                await apiRequest('/admin/packaging-items', { method: 'POST', body: JSON.stringify({ name: newItem.name, unitCost: Number(newItem.unitCost) }) });
                setNewItem({ name: '', unitCost: '' });
              },
              'Packaging type added.',
            );
          }}
        >
          <label className="flex-1 min-w-[12rem] space-y-1 text-sm">
            <span className="font-semibold">New packaging type</span>
            <input className="field" maxLength={80} value={newItem.name} onChange={(e) => setNewItem((n) => ({ ...n, name: e.target.value }))} />
          </label>
          <label className="space-y-1 text-sm">
            <span className="font-semibold">Price (₹)</span>
            <input type="number" min={0} step="0.5" className="field !w-28" value={newItem.unitCost} onChange={(e) => setNewItem((n) => ({ ...n, unitCost: e.target.value }))} />
          </label>
          <button type="submit" className="btn-secondary !py-2.5" disabled={busy === 'new-item' || newItem.name.trim().length < 2 || newItem.unitCost === ''}>
            Add
          </button>
        </form>
      </div>
    </section>
  );
}
