'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { Modal } from './Modal';
import { apiRequest } from '@/services/api';
import { useApp } from './AppContext';
import { showDonations, tr, withinKm } from '@/services/i18n-labels';
import { EMPTY_FILTERS, FILTER_GROUPS, FindFilters, RADIUS_OPTIONS, toQuery, toggle } from '@/lib/findFood';

/**
 * Filter drawer. Changes stay in a draft until "Show results"; the button shows
 * how many donations the draft matches, counted by the API.
 */
export function FilterDrawer({
  open,
  onClose,
  value,
  onApply,
  origin,
  fromDevice = false,
  q,
  localCount,
}: {
  open: boolean;
  onClose: () => void;
  value: FindFilters;
  onApply: (f: FindFilters) => void;
  origin: { lat: number; lng: number } | null;
  /** True when distances are measured from the person's own location. */
  fromDevice?: boolean;
  q: string;
  /** For demo data: counts the draft in the browser instead of asking the API. */
  localCount?: (f: FindFilters) => number;
}) {
  const { lang } = useApp();
  const T = (s: string) => tr(lang, s);
  const [draft, setDraft] = useState<FindFilters>(value);
  const [count, setCount] = useState<number | null>(null);
  const [custom, setCustom] = useState('');

  useEffect(() => {
    if (open) {
      setDraft(value);
      setCustom(value.radiusKm != null && !RADIUS_OPTIONS.includes(value.radiusKm) ? String(value.radiusKm) : '');
    }
  }, [open, value]);

  useEffect(() => {
    if (!open) return;
    if (localCount) {
      setCount(localCount(draft));
      return;
    }
    setCount(null);
    const t = setTimeout(() => {
      apiRequest<{ total: number }>(`/listings/nearby?${toQuery(draft, { q, origin, limit: 1 })}`)
        .then((r) => setCount(r.total))
        .catch(() => setCount(null));
    }, 250);
    return () => clearTimeout(t);
  }, [draft, open, origin, q, localCount]);

  return (
    <Modal open={open} onClose={onClose} labelledBy="filters-title" position="top" className="max-w-3xl p-0 max-h-[88vh] flex flex-col">
      <div className="px-6 pt-6 pb-3 border-b border-provecho-border">
        <h2 id="filters-title" className="text-2xl font-bold">{T('Filters')}</h2>
        <p className="text-sm text-provecho-muted">{T('All filters work together. Inside one group, any ticked option matches.')}</p>
      </div>
      <div className="overflow-y-auto px-6 py-4 space-y-6">
        <fieldset className="space-y-2">
          <legend className="font-bold">{T('Distance')}</legend>
          <div className="flex flex-wrap gap-2">
            {[null, ...RADIUS_OPTIONS].map((r) => (
              <button
                key={String(r)}
                type="button"
                className="chip"
                aria-pressed={draft.radiusKm === r && !custom}
                onClick={() => {
                  setCustom('');
                  setDraft((d) => ({ ...d, radiusKm: r }));
                }}
              >
                {r == null ? T('Any distance') : withinKm(lang, r)}
              </button>
            ))}
            <label className="chip gap-2">
              {T('Custom')}
              <input
                type="number"
                min={1}
                max={100}
                inputMode="numeric"
                aria-label={T('Custom distance in kilometres')}
                className="w-16 rounded-lg border border-provecho-border px-2 py-1 text-sm"
                value={custom}
                onChange={(e) => {
                  setCustom(e.target.value);
                  const n = Number(e.target.value);
                  setDraft((d) => ({ ...d, radiusKm: Number.isFinite(n) && n >= 1 && n <= 100 ? n : null }));
                }}
              />
              km
            </label>
          </div>
          {!fromDevice && <p className="text-xs text-provecho-muted">{T('Distances are measured from Bengaluru city centre until you share your location.')}</p>}
        </fieldset>

        {FILTER_GROUPS.map((g) => (
          <fieldset key={g.key} className="space-y-2">
            <legend className="font-bold">{T(g.title)}</legend>
            <div className="flex flex-wrap gap-2">
              {g.options.map((o) => {
                const on = draft[g.key].includes(o.value);
                return (
                  <button
                    key={o.value}
                    type="button"
                    className="chip"
                    aria-pressed={on}
                    onClick={() => setDraft((d) => ({ ...d, [g.key]: toggle(d[g.key], o.value) }))}
                  >
                    {T(o.label)}
                  </button>
                );
              })}
            </div>
            {g.note && <p className="text-xs text-provecho-muted">{T(g.note)}</p>}
          </fieldset>
        ))}
      </div>
      <div className="px-6 py-4 border-t border-provecho-border flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          className="font-semibold text-provecho-primary underline underline-offset-4 touch-target"
          onClick={() => {
            setCustom('');
            setDraft({ ...EMPTY_FILTERS, sort: draft.sort });
          }}
        >
          {T('Reset all')}
        </button>
        <button
          type="button"
          className="btn-primary"
          onClick={() => {
            onApply(draft);
            onClose();
          }}
        >
          {count == null ? T('Show results') : count === 0 ? T('No matches: show anyway') : showDonations(lang, count)}
        </button>
      </div>
    </Modal>
  );
}

/** Search box with suggestions (food, categories, donors, areas). ARIA combobox pattern. */
export function FoodSearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  const [text, setText] = useState(value);
  const [items, setItems] = useState<{ kind: string; label: string }[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => setText(value), [value]);

  const update = (v: string) => {
    setText(v);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      onChange(v);
      if (v.trim().length >= 2) {
        apiRequest<{ kind: string; label: string }[]>(`/listings/suggest?q=${encodeURIComponent(v.trim())}`)
          .then((r) => {
            setItems(r);
            setActive(-1);
            setOpen(r.length > 0);
          })
          .catch(() => setItems([]));
      } else {
        setItems([]);
        setOpen(false);
      }
    }, 300);
  };

  const choose = (label: string) => {
    setText(label);
    onChange(label);
    setOpen(false);
  };

  const KIND: Record<string, string> = { food: 'Food', category: 'Category', donor: 'Donor', area: 'Area' };

  return (
    <div className="relative flex-1 max-w-xl">
      <label htmlFor="food-search" className="sr-only">Search food, category, donor or area</label>
      <Search className="w-5 h-5 text-provecho-muted absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
      <input
        id="food-search"
        type="search"
        role="combobox"
        aria-expanded={open}
        aria-controls="food-search-list"
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `food-sug-${active}` : undefined}
        autoComplete="off"
        value={text}
        placeholder={placeholder}
        className="field !rounded-full !pl-12"
        onChange={(e) => update(e.target.value)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (!open) return;
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActive((a) => Math.min(items.length - 1, a + 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActive((a) => Math.max(-1, a - 1));
          } else if (e.key === 'Enter' && active >= 0) {
            e.preventDefault();
            choose(items[active].label);
          } else if (e.key === 'Escape') {
            setOpen(false);
          }
        }}
      />
      {open && (
        <ul id="food-search-list" role="listbox" className="absolute z-30 mt-2 w-full card p-1.5 shadow-lg">
          {items.map((it, i) => (
            <li
              key={`${it.kind}-${it.label}`}
              id={`food-sug-${i}`}
              role="option"
              aria-selected={i === active}
              className={`flex items-center justify-between gap-3 rounded-xl px-3 py-2 cursor-pointer ${i === active ? 'bg-provecho-light' : 'hover:bg-provecho-tint'}`}
              onMouseDown={(e) => {
                e.preventDefault();
                choose(it.label);
              }}
            >
              <span>{it.label}</span>
              <span className="text-xs text-provecho-muted">{KIND[it.kind] ?? ''}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
