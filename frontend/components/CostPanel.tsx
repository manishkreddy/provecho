'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { IndianRupee, Plus, Trash2 } from 'lucide-react';
import { apiRequest } from '@/services/api';
import { FormAlert } from './FormAlert';
import { COST_ARRANGEMENT_OPTIONS, CostArrangement, PickupCosts, rupees, whoPaysIn } from '@/lib/costs';
import { useApp } from './AppContext';
import { tr, trf } from '@/services/i18n-labels';

type Role = 'receiver' | 'donor' | 'volunteer';

/**
 * Cost breakdown for a volunteer delivery (spec Part 9): fuel estimate,
 * packaging, the total, who covers it, and the agreements still needed.
 * Food and the platform are always Rs 0, and no money moves through Provecho.
 */
export function CostPanel({ pickupId, role, onChange }: { pickupId: string; role: Role; onChange?: () => void }) {
  const { lang } = useApp();
  const T = (s: string) => tr(lang, s);
  const [costs, setCosts] = useState<PickupCosts | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [items, setItems] = useState<{ id: string; name: string; unit_cost: number }[]>([]);
  const [lines, setLines] = useState<{ itemId: string; quantity: number }[]>([]);
  const [editingPack, setEditingPack] = useState(false);
  const [choice, setChoice] = useState<CostArrangement>('receiver');
  const [share, setShare] = useState(50);
  const [changing, setChanging] = useState(false);

  const load = useCallback(async () => {
    try {
      const c = await apiRequest<PickupCosts>(`/pickups/${pickupId}/costs`);
      setCosts(c);
      setLines(c.packaging.map((p) => ({ itemId: p.id, quantity: p.quantity })));
      if (c.arrangement) setChoice(c.arrangement);
      if (c.donor_share_percent) setShare(c.donor_share_percent);
    } catch (err: any) {
      setError(err?.message || tr(lang, 'Could not load the cost estimate.'));
    }
  }, [pickupId, lang]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (role === 'donor' && editingPack && items.length === 0) {
      apiRequest<any>('/costs/settings').then((s) => setItems(s.packaging_items ?? [])).catch(() => setItems([]));
    }
  }, [role, editingPack, items.length]);

  const act = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      await load();
      onChange?.();
    } catch (err: any) {
      setError(err?.message || T('That did not work. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  if (!costs) return error ? <FormAlert tone="error">{error}</FormAlert> : null;
  const e = costs.estimate;
  const editable = costs.status === 'confirmed';
  const needsMe = role !== 'volunteer' && costs.missing_agreements.includes(role);
  const itemName = (id: string) => items.find((i) => i.id === id)?.name ?? costs.packaging.find((p) => p.id === id)?.name ?? '';

  return (
    <div className="rounded-2xl border border-provecho-border p-4 space-y-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold flex items-center gap-1.5">
          <IndianRupee className="w-4 h-4 text-provecho-primary" aria-hidden="true" /> {T('Delivery costs (estimate)')}
        </p>
        <span className={`tag ${costs.ready ? '' : '!bg-amber-50 !text-amber-900 !border-amber-200'}`}>
          {costs.ready ? whoPaysIn(lang, costs.arrangement, costs.donor_share_percent) : T('Waiting for agreement')}
        </span>
      </div>

      <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1">
        <dt>{T('Food')}</dt>
        <dd className="text-right">₹0</dd>
        <dt>{T('Provecho commission')}</dt>
        <dd className="text-right">₹0</dd>
        <dt>
          {trf(lang, 'Fuel: about {km} km by two-wheeler ÷ mileage × {price}/litre', { km: e.route_km ?? '–', price: rupees(e.fuel_price_per_litre) })}
        </dt>
        <dd className="text-right">{rupees(e.fuel_cost)}</dd>
        <dt>{costs.packaging.length ? T('Packaging') : T('Packaging (none listed)')}</dt>
        <dd className="text-right">{rupees(e.packaging_cost)}</dd>
        {costs.packaging.map((p) => (
          <React.Fragment key={p.id}>
            <dt className="pl-3 text-provecho-muted">
              {trf(lang, '{qty} × {name} at {price}', { qty: p.quantity, name: p.name, price: rupees(p.unit_cost) })}
            </dt>
            <dd className="text-right text-provecho-muted">{rupees(p.quantity * p.unit_cost)}</dd>
          </React.Fragment>
        ))}
        <dt className="font-bold border-t border-provecho-border pt-1">{T('Total estimate')}</dt>
        <dd className="font-bold text-right border-t border-provecho-border pt-1">{rupees(e.total)}</dd>
      </dl>

      {costs.arrangement === 'receiver' && (
        <p>
          {trf(lang, 'Your organisation pays only the fuel: {amount}. Packaging is provided by the donor.', { amount: rupees(costs.shares.receiver) })}
        </p>
      )}
      {costs.arrangement === 'shared' && (
        <p>
          {trf(lang, 'Donor covers {donor}, receiver covers {receiver}.', { donor: rupees(costs.shares.donor), receiver: rupees(costs.shares.receiver) })}
        </p>
      )}
      {!costs.ready && costs.missing_agreements.length > 0 && (
        <p className="text-amber-900">
          {trf(lang, 'Volunteers are offered this delivery once {who}.', {
            who: costs.missing_agreements
              .map((m) => T(m === 'arrangement' ? 'the receiver chooses who covers costs' : m === 'admin' ? 'Provecho approves' : m === 'donor' ? 'the donor agrees' : 'the receiver agrees'))
              .join(T(' and ')),
          })}
        </p>
      )}
      {costs.reimbursement.status !== 'not_applicable' && (
        <p>
          {trf(lang, 'Volunteer travel cost: {amount}', { amount: rupees(costs.reimbursement.amount) })}{' '}
          {costs.reimbursement.status === 'paid_outside' ? T('(recorded as paid outside Provecho)') : T('(waiting to be paid)')}
        </p>
      )}

      {error && <FormAlert tone="error">{error}</FormAlert>}

      {/* Receiver: choose who covers it */}
      {role === 'receiver' && editable && (changing || !costs.arrangement) && (
        <div className="space-y-2">
          <label className="block space-y-1">
            <span className="font-semibold">{T('Who covers the estimate?')}</span>
            <select className="field" value={choice} onChange={(ev) => setChoice(ev.target.value as CostArrangement)}>
              {COST_ARRANGEMENT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{T(o.label)}</option>
              ))}
            </select>
            <span className="text-xs text-provecho-muted block">{T(COST_ARRANGEMENT_OPTIONS.find((o) => o.value === choice)?.hint ?? '')}</span>
          </label>
          {choice === 'shared' && (
            <label className="block space-y-1">
              <span className="font-semibold">{trf(lang, "Donor's share: {n}%", { n: share })}</span>
              <input type="range" min={10} max={90} step={10} value={share} onChange={(ev) => setShare(Number(ev.target.value))} className="w-full h-11 accent-[rgb(var(--pv-primary))]" />
            </label>
          )}
          <button
            type="button"
            className="btn-primary !py-2"
            disabled={busy}
            onClick={() =>
              act(async () => {
                await apiRequest(`/pickups/${pickupId}/cost-arrangement`, {
                  method: 'PATCH',
                  body: JSON.stringify({ arrangement: choice, donorSharePercent: choice === 'shared' ? share : undefined }),
                });
                setChanging(false);
              })
            }
          >
            {choice === 'receiver' ? T('Agree and save') : T('Save')}
          </button>
        </div>
      )}
      {role === 'receiver' && editable && costs.arrangement && !changing && (
        <button type="button" className="text-sm font-semibold text-provecho-primary hover:underline touch-target" onClick={() => setChanging(true)}>
          {T('Change who covers costs')}
        </button>
      )}

      {needsMe && editable && costs.arrangement && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn-primary !py-2"
            disabled={busy}
            onClick={() => act(() => apiRequest(`/pickups/${pickupId}/cost-agreement`, { method: 'POST', body: '{}' }))}
          >
            {trf(lang, 'I agree to cover {amount}', { amount: role === 'donor' ? rupees(costs.shares.donor) : rupees(costs.shares.receiver) })}
          </button>
          {role === 'donor' && (
            <button
              type="button"
              className="btn-secondary !py-2"
              disabled={busy}
              onClick={() => act(() => apiRequest(`/pickups/${pickupId}/cost-decline`, { method: 'POST', body: '{}' }))}
            >
              {T("Sorry, I can't")}
            </button>
          )}
        </div>
      )}

      {/* Donor: packaging */}
      {role === 'donor' && editable && !editingPack && (
        <button type="button" className="text-sm font-semibold text-provecho-primary hover:underline touch-target" onClick={() => setEditingPack(true)}>
          {costs.packaging.length ? T('Change packaging') : T('Add packaging needed for this pickup')}
        </button>
      )}
      {role === 'donor' && editable && editingPack && (
        <div className="space-y-2">
          <p className="font-semibold">{T('Food-grade packaging for this pickup')}</p>
          {lines.map((l, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2">
              <select
                className="field !w-auto flex-1 min-w-[12rem]"
                value={l.itemId}
                aria-label={T('Packaging type')}
                onChange={(ev) => setLines((ls) => ls.map((x, j) => (j === i ? { ...x, itemId: ev.target.value } : x)))}
              >
                {!items.some((it) => it.id === l.itemId) && <option value={l.itemId}>{itemName(l.itemId)}</option>}
                {items.map((it) => (
                  <option key={it.id} value={it.id}>{trf(lang, '{name} ({price} each)', { name: it.name, price: rupees(it.unit_cost) })}</option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                max={1000}
                aria-label={T('How many')}
                className="field !w-24"
                value={l.quantity}
                onChange={(ev) => setLines((ls) => ls.map((x, j) => (j === i ? { ...x, quantity: Number(ev.target.value) } : x)))}
              />
              <button type="button" className="touch-target text-red-700" aria-label={T('Remove')} onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))}>
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          ))}
          {items.length > 0 && (
            <button
              type="button"
              className="text-sm font-semibold text-provecho-primary inline-flex items-center gap-1 touch-target"
              onClick={() => setLines((ls) => [...ls, { itemId: items[0].id, quantity: 1 }])}
            >
              <Plus className="w-4 h-4" aria-hidden="true" /> {T('Add a packaging type')}
            </button>
          )}
          <p className="text-xs text-provecho-muted">{T('Only list packaging you actually need. Prices are set by Provecho with no margin.')}</p>
          <div className="flex gap-2">
            <button type="button" className="btn-secondary !py-2" onClick={() => setEditingPack(false)}>{T('Cancel')}</button>
            <button
              type="button"
              className="btn-primary !py-2"
              disabled={busy || lines.some((l) => !l.quantity || l.quantity < 1)}
              onClick={() =>
                act(async () => {
                  await apiRequest(`/pickups/${pickupId}/packaging`, { method: 'PUT', body: JSON.stringify({ lines }) });
                  setEditingPack(false);
                })
              }
            >
              {T('Save packaging')}
            </button>
          </div>
        </div>
      )}

      <p className="text-xs text-provecho-muted">
        {T('Estimates only. Fuel is settled directly between the people involved, never paid to Provecho. No money is taken through this site.')}
      </p>
    </div>
  );
}
