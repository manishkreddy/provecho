'use client';

import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Modal } from './Modal';
import { FormAlert } from './FormAlert';
import { apiRequest } from '@/services/api';
import { PACKING_STYLES } from '@/lib/donors';
import { ALLERGEN_OPTIONS } from '@/lib/listings';

function toLocalInput(d?: string | Date | null) {
  if (!d) return '';
  const x = new Date(d);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}T${pad(x.getHours())}:${pad(x.getMinutes())}`;
}

/**
 * Edit an open donation. Safety facts can only get stricter: the safe-to-eat time can move
 * earlier and allergens can be added. The API enforces the same rules.
 */
export function EditDonation({ listing, onClose, onSaved }: { listing: any | null; onClose: () => void; onSaved: () => void }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [instructions, setInstructions] = useState('');
  const [safeUntil, setSafeUntil] = useState('');
  const [pickupStart, setPickupStart] = useState('');
  const [pickupEnd, setPickupEnd] = useState('');
  const [packing, setPacking] = useState('');
  const [allergens, setAllergens] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!listing) return;
    setTitle(listing.title ?? '');
    setDescription(listing.description ?? '');
    setInstructions(listing.pickup_instructions ?? '');
    setSafeUntil(toLocalInput(listing.safe_until));
    setPickupStart(toLocalInput(listing.pickup_window_start));
    setPickupEnd(toLocalInput(listing.pickup_window_end));
    setPacking(listing.packing_style ?? '');
    setAllergens(listing.allergens ?? []);
    setError(null);
  }, [listing]);

  if (!listing) return null;
  const original: string[] = listing.allergens ?? [];
  const maxSafe = toLocalInput(listing.safe_until);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (title.trim().length < 3) return setError('Please keep a food name.');
    if (safeUntil && new Date(safeUntil) > new Date(listing.safe_until)) {
      return setError('The safe-to-eat time can only be made earlier.');
    }
    setSaving(true);
    try {
      await apiRequest(`/listings/${listing.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          pickupInstructions: instructions.trim(),
          safeUntil: safeUntil ? new Date(safeUntil).toISOString() : undefined,
          pickupWindowStart: pickupStart ? new Date(pickupStart).toISOString() : null,
          pickupWindowEnd: pickupEnd ? new Date(pickupEnd).toISOString() : null,
          packingStyle: packing || undefined,
          allergens,
        }),
      });
      onSaved();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Could not save your changes.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={Boolean(listing)} onClose={onClose} labelledBy="edit-donation-title" className="max-w-lg">
      <form onSubmit={save} className="space-y-4" noValidate>
        <h2 id="edit-donation-title" className="text-2xl font-bold">
          Edit donation
        </h2>
        <p className="text-sm text-provecho-muted">
          Anyone who has already requested this food will be told what changed. To make the food safe for longer or
          remove an allergen, cancel this donation and post a new one.
        </p>
        <div>
          <label htmlFor="ed-title" className="block font-semibold mb-1.5">Food name</label>
          <input id="ed-title" className="field" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} />
        </div>
        <div>
          <label htmlFor="ed-desc" className="block font-semibold mb-1.5">Description</label>
          <input id="ed-desc" className="field" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={1200} />
        </div>
        <div>
          <label htmlFor="ed-instr" className="block font-semibold mb-1.5">
            Pickup instructions <span className="font-normal text-provecho-muted">(shown after you accept a request)</span>
          </label>
          <input id="ed-instr" className="field" value={instructions} onChange={(e) => setInstructions(e.target.value)} maxLength={1000} />
        </div>
        <div>
          <label htmlFor="ed-safe" className="block font-semibold mb-1.5">Safe to eat until (earlier only)</label>
          <input id="ed-safe" type="datetime-local" className="field" value={safeUntil} max={maxSafe} onChange={(e) => setSafeUntil(e.target.value)} />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="ed-ps" className="block font-semibold mb-1.5">Pickup from</label>
            <input id="ed-ps" type="datetime-local" className="field" value={pickupStart} onChange={(e) => setPickupStart(e.target.value)} />
          </div>
          <div>
            <label htmlFor="ed-pe" className="block font-semibold mb-1.5">Pickup until</label>
            <input id="ed-pe" type="datetime-local" className="field" value={pickupEnd} max={safeUntil || maxSafe} onChange={(e) => setPickupEnd(e.target.value)} />
          </div>
        </div>
        <div>
          <label htmlFor="ed-pack" className="block font-semibold mb-1.5">Packing</label>
          <select id="ed-pack" className="field" value={packing} onChange={(e) => setPacking(e.target.value)}>
            <option value="">Not given</option>
            {PACKING_STYLES.map((p) => (
              <option key={p.value} value={p.value}>{p.label}</option>
            ))}
          </select>
        </div>
        <fieldset>
          <legend className="font-semibold mb-2">Allergens (you can add, not remove)</legend>
          <div className="flex flex-wrap gap-2">
            {ALLERGEN_OPTIONS.map((a) => {
              const on = allergens.includes(a.value);
              const locked = original.includes(a.value);
              return (
                <button
                  key={a.value}
                  type="button"
                  className="chip"
                  aria-pressed={on}
                  disabled={locked}
                  onClick={() => setAllergens((xs) => (on ? xs.filter((x) => x !== a.value) : [...xs, a.value]))}
                >
                  {a.label}
                </button>
              );
            })}
          </div>
        </fieldset>
        {error && <FormAlert tone="error">{error}</FormAlert>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving && <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />}
            Save changes
          </button>
        </div>
      </form>
    </Modal>
  );
}
