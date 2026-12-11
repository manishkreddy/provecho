'use client';

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { gsap } from 'gsap';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Save,
  Camera,
  Lock,
  Utensils,
  Croissant,
  Apple,
  Package,
  Search,
  Flame,
  Thermometer,
  Snowflake,
  X,
  Loader2,
} from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { FoodCard } from '@/components/FoodCard';
import { Celebration } from '@/components/Celebration';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { apiRequest } from '@/services/api';
import { supabase } from '@/services/supabase';
import { prefersReducedMotion } from '@/lib/motion';
import { BENGALURU_CENTRE, Listing } from '@/lib/listings';
import { stripImageMetadata } from '@/lib/image';

const LocationPicker = dynamic(() => import('@/components/LocationPicker').then((m) => m.LocationPicker), {
  ssr: false,
  loading: () => <div className="h-72 rounded-[20px] bg-provecho-light animate-pulse" />,
});

const TOTAL_STEPS = 7;
const DRAFT_KEY = 'provecho:donate-draft';
const HOUR = 3600_000;

const STEP_TITLES = [
  'What food are you sharing?',
  'How much is there?',
  'When was it made, and how long is it safe?',
  'Storage and allergens',
  'Where should it be picked up?',
  'Add a photo',
  'Check and publish',
];
const STEP_SHORT = ['Food', 'Amount', 'Freshness', 'Safety', 'Pickup', 'Photo', 'Review'];

const CATEGORIES = [
  { slug: 'cooked-meals', label: 'Cooked Meals', unit: 'portions', Icon: Utensils },
  { slug: 'bakery-bread', label: 'Bakery & Bread', unit: 'packets', Icon: Croissant },
  { slug: 'fresh-produce', label: 'Fresh Produce', unit: 'kg', Icon: Apple },
  { slug: 'packaged-grains', label: 'Packaged Staples', unit: 'packets', Icon: Package },
] as const;

const UNITS = [
  { value: 'portions', label: 'Meal portions' },
  { value: 'kg', label: 'kg' },
  { value: 'packets', label: 'Packets' },
  { value: 'boxes', label: 'Boxes' },
  { value: 'liters', label: 'Litres' },
];

const PREPARED = [
  { key: 'now', label: 'Prepared just now', hoursAgo: 0 },
  { key: '1h', label: '1 hour ago', hoursAgo: 1 },
  { key: '2h', label: '2 hours ago', hoursAgo: 2 },
] as const;

const SAFE = [
  { key: '3h', label: 'Next 3 hours', hours: 3 },
  { key: '6h', label: 'Next 6 hours', hours: 6 },
  { key: 'custom', label: 'Custom time', hours: 0 },
] as const;

const STORAGE = [
  { value: 'hot_held', label: 'Hot', Icon: Flame },
  { value: 'room_temperature', label: 'Room Temperature', Icon: Thermometer },
  { value: 'refrigerated', label: 'Refrigerated', Icon: Snowflake },
];

const ALLERGENS = [
  { value: 'nuts', label: 'Nuts' },
  { value: 'dairy', label: 'Dairy' },
  { value: 'gluten', label: 'Gluten' },
  { value: 'soy', label: 'Soy' },
];

interface DraftForm {
  title: string;
  note: string;
  categorySlug: string;
  quantity: number;
  unit: string;
  preparedKey: 'now' | '1h' | '2h';
  safeKey: '3h' | '6h' | 'custom';
  customSafeUntil: string;
  vegetarian: boolean;
  storage: string;
  allergens: string[];
  noAllergens: boolean;
  addressQuery: string;
  exactAddress: string;
  approximateArea: string;
  city: string;
  lat: number;
  lng: number;
  safetyConfirmed: boolean;
}

const EMPTY: DraftForm = {
  title: '',
  note: '',
  categorySlug: 'cooked-meals',
  quantity: 20,
  unit: 'portions',
  preparedKey: 'now',
  safeKey: '3h',
  customSafeUntil: '',
  vegetarian: false,
  storage: '',
  allergens: [],
  noAllergens: false,
  addressQuery: '',
  exactAddress: '',
  approximateArea: '',
  city: 'Bengaluru',
  lat: BENGALURU_CENTRE.lat,
  lng: BENGALURU_CENTRE.lng,
  safetyConfirmed: false,
};

function toLocalInput(d: Date) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function DonateFoodPage() {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState<DraftForm>(EMPTY);
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [photo, setPhoto] = useState<{ file: File; url: string } | null>(null);
  const [confirmRemovePhoto, setConfirmRemovePhoto] = useState(false);
  const [stepError, setStepError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<{ photoSkipped: boolean } | null>(null);
  const [categoryIds, setCategoryIds] = useState<Record<string, string>>({});
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<any[]>([]);
  const panelRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const direction = useRef(1);
  const qtyRef = useRef<HTMLInputElement>(null);
  const qtySeen = useRef(false);

  // Little bounce on the quantity when a +/− button changes it.
  useEffect(() => {
    if (!qtySeen.current) {
      qtySeen.current = true;
      return;
    }
    if (!qtyRef.current || prefersReducedMotion() || document.activeElement === qtyRef.current) return;
    gsap.fromTo(qtyRef.current, { scale: 1.18 }, { scale: 1, duration: 0.45, ease: 'back.out(3)', clearProps: 'transform' });
  }, [form.quantity]);
  const firstRender = useRef(true);

  const set = <K extends keyof DraftForm>(key: K, value: DraftForm[K]) => setForm((f) => ({ ...f, [key]: value }));

  // Restore a saved draft and load category ids from the API.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        setForm({ ...EMPTY, ...saved.form });
        if (saved.step) setStep(Math.min(Math.max(1, saved.step), TOTAL_STEPS));
        setNotice('We restored your saved draft.');
      }
    } catch {
      /* ignore */
    }
    apiRequest<any[]>('/listings/categories')
      .then((rows) => setCategoryIds(Object.fromEntries(rows.map((r) => [r.slug, r.id]))))
      .catch(() => {});
  }, []);

  // Animate step changes and move focus to the new step heading.
  useLayoutEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    headingRef.current?.focus({ preventScroll: true });
    if (!panelRef.current || prefersReducedMotion()) return;
    const tween = gsap.fromTo(
      panelRef.current,
      { autoAlpha: 0, x: 28 * direction.current },
      { autoAlpha: 1, x: 0, duration: 0.45, ease: 'power3.out', clearProps: 'transform' },
    );
    return () => {
      tween.kill();
    };
  }, [step]);

  const preparedAt = useMemo(() => {
    const h = PREPARED.find((p) => p.key === form.preparedKey)?.hoursAgo ?? 0;
    return new Date(startedAt - h * HOUR);
  }, [form.preparedKey, startedAt]);

  const safeUntil = useMemo(() => {
    if (form.safeKey === 'custom') return form.customSafeUntil ? new Date(form.customSafeUntil) : null;
    const h = SAFE.find((s) => s.key === form.safeKey)?.hours ?? 3;
    return new Date(startedAt + h * HOUR);
  }, [form.safeKey, form.customSafeUntil, startedAt]);

  const validate = (s: number): string | null => {
    switch (s) {
      case 1:
        return form.title.trim().length < 3 ? 'Please tell us the name of the food.' : null;
      case 2:
        return form.quantity < 1 ? 'Please add how much food there is.' : null;
      case 3:
        if (!safeUntil || Number.isNaN(safeUntil.getTime())) return 'Please choose until when the food is safe to eat.';
        if (safeUntil.getTime() <= Date.now()) return 'The safe-to-eat time must be later than now.';
        return null;
      case 4:
        if (!form.storage) return 'Please choose how the food is stored.';
        if (!form.noAllergens && form.allergens.length === 0)
          return 'Please choose any allergens, or "No Known Allergens".';
        return null;
      case 5:
        if (!form.exactAddress.trim()) return 'Please add the pickup address.';
        if (!form.approximateArea.trim()) return 'Please add the area name, for example Indiranagar.';
        return null;
      default:
        return null;
    }
  };

  const goTo = (next: number) => {
    if (next > step) {
      const err = validate(step);
      if (err) {
        setStepError(err);
        return;
      }
    }
    setStepError(null);
    direction.current = next > step ? 1 : -1;
    setStep(next);
  };

  const saveDraft = () => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ form, step }));
      setNotice('Draft saved on this device. You can come back and finish later.');
    } catch {
      setNotice('Could not save the draft on this device.');
    }
  };

  const searchAddress = async () => {
    const q = form.addressQuery.trim();
    if (!q) return;
    setSearching(true);
    setResults([]);
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=5&countrycodes=in&q=${encodeURIComponent(
        `${q}, ${form.city}`,
      )}`;
      const res = await fetch(url, { headers: { Accept: 'application/json' } });
      const rows = await res.json();
      setResults(rows);
      if (rows.length === 0) setStepError('No places found. Try a landmark or street name, or drag the pin on the map.');
      else setStepError(null);
    } catch {
      setStepError('Address search is not available right now. You can drag the pin on the map instead.');
    } finally {
      setSearching(false);
    }
  };

  const pickResult = (r: any) => {
    const a = r.address || {};
    setForm((f) => ({
      ...f,
      lat: Number(r.lat),
      lng: Number(r.lon),
      exactAddress: f.exactAddress || r.display_name,
      approximateArea: a.suburb || a.neighbourhood || a.city_district || a.quarter || f.approximateArea,
      city: a.city || a.town || f.city,
    }));
    setResults([]);
  };

  const onPhoto = (file?: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setStepError('Please choose a photo (JPG or PNG).');
      return;
    }
    if (photo) URL.revokeObjectURL(photo.url);
    setPhoto({ file, url: URL.createObjectURL(file) });
    setStepError(null);
  };

  const previewListing: Listing = {
    id: 'preview',
    title: form.title || 'Your food',
    availableQuantity: form.quantity,
    quantityUnit: form.unit,
    approximateArea: form.approximateArea || 'Your area',
    city: form.city,
    preparedAt: preparedAt.toISOString(),
    safeUntil: (safeUntil ?? new Date(Date.now() + 3 * HOUR)).toISOString(),
    categoryName: CATEGORIES.find((c) => c.slug === form.categorySlug)?.label ?? '',
    imageUrl: photo?.url,
    dietaryTags: form.vegetarian ? ['vegetarian'] : [],
    allergens: form.noAllergens ? [] : form.allergens,
    storageMethod: form.storage || undefined,
  };

  const uploadPhoto = async (): Promise<string | null> => {
    if (!photo || !supabase) return null;
    try {
      // Never upload the original: it can hold the camera's GPS position (the donor's exact address).
      const clean = await stripImageMetadata(photo.file);
      if (!clean) return null;
      const path = `listings/${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`;
      const { error } = await supabase.storage
        .from('food-photos')
        .upload(path, clean, { upsert: false, contentType: 'image/jpeg' });
      if (error) return null;
      return supabase.storage.from('food-photos').getPublicUrl(path).data.publicUrl;
    } catch {
      return null;
    }
  };

  const publish = async () => {
    setSubmitError(null);
    if (!form.safetyConfirmed) {
      setSubmitError('Please confirm the food safety check before publishing.');
      return;
    }
    for (let s = 1; s <= 5; s++) {
      const err = validate(s);
      if (err) {
        setSubmitError(`Step ${s}: ${err}`);
        return;
      }
    }
    setSubmitting(true);
    try {
      const imageUrl = await uploadPhoto();
      await apiRequest('/listings', {
        method: 'POST',
        body: JSON.stringify({
          categoryId: categoryIds[form.categorySlug] || '00000000-0000-0000-0000-000000000001',
          title: form.title.trim(),
          description: form.note.trim() || undefined,
          totalQuantity: form.quantity,
          quantityUnit: form.unit,
          preparedAt: preparedAt.toISOString(),
          safeUntil: safeUntil!.toISOString(),
          city: form.city,
          approximateArea: form.approximateArea.trim(),
          exactPickupAddress: form.exactAddress.trim(),
          latitude: form.lat,
          longitude: form.lng,
          imageUrls: imageUrl ? [imageUrl] : [],
          dietaryTags: form.vegetarian ? ['vegetarian'] : [],
          storageMethod: form.storage,
          allergens: form.noAllergens ? [] : form.allergens,
          packagingCondition: 'sealed_food_grade',
          donorSafetyConfirmed: true,
          isDraft: false,
        }),
      });
      localStorage.removeItem(DRAFT_KEY);
      setSubmitted({ photoSkipped: Boolean(photo && !imageUrl) });
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    } catch (err: any) {
      setSubmitError(
        err.message === 'Failed to fetch'
          ? 'We could not reach Provecho. Check your connection and try again. Your draft is still here.'
          : /paused on your account/.test(err.message || '')
            ? err.message
            : `${err.message || 'Could not publish.'} You need to be signed in as a donor to publish.`,
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <main id="main-content" className="flex-1 flex items-center justify-center px-4 py-16">
          <div className="max-w-md w-full card p-8 text-center space-y-5">
            <Celebration />
            <h1 className="text-[2rem] text-provecho-text">Thank you. Your food is listed.</h1>
            <p className="inline-flex rounded-full bg-provecho-light text-provecho-primaryDark px-4 py-2 font-bold">
              You shared {form.quantity} {UNITS.find((u) => u.value === form.unit)?.label.toLowerCase() ?? form.unit} of {form.title.trim()}
            </p>
            <p className="text-provecho-muted">
              Verified food receivers nearby can now see it and send a request. You choose who collects it.
            </p>
            {submitted.photoSkipped && (
              <p className="text-sm rounded-2xl bg-provecho-accentTint text-provecho-accentText px-4 py-3">
                Your photo could not be uploaded, so the listing was published without it.
              </p>
            )}
            <div className="flex flex-col gap-3 pt-2">
              <Link href="/dashboard/donor" className="btn-primary w-full">
                Go to my donations
              </Link>
              <button
                type="button"
                onClick={() => {
                  setSubmitted(null);
                  setForm(EMPTY);
                  setPhoto(null);
                  setStartedAt(Date.now());
                  setStep(1);
                }}
                className="btn-secondary w-full"
              >
                Donate more food
              </button>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const safeLabel = safeUntil && !Number.isNaN(safeUntil.getTime())
    ? safeUntil.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
    : null;

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 w-full max-w-3xl mx-auto px-[4%] pt-10 pb-10">
        {/* Progress header */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <p className="font-bold text-provecho-muted" aria-live="polite">
            Donate Food <span aria-hidden="true">·</span> Step {step} of {TOTAL_STEPS}
          </p>
          <button type="button" onClick={saveDraft} className="btn-secondary !py-2 !px-5 !min-h-[3rem]">
            <Save className="w-4 h-4" aria-hidden="true" />
            Save Draft
          </button>
        </div>
        <ol className="grid grid-cols-7 gap-1.5 mb-8" aria-label="Donation steps">
          {STEP_SHORT.map((label, i) => {
            const n = i + 1;
            const state = n < step ? 'done' : n === step ? 'current' : 'todo';
            return (
              <li key={label} className="flex flex-col gap-1.5" aria-current={state === 'current' ? 'step' : undefined}>
                <span
                  className={`h-2.5 rounded-full transition-colors duration-300 ${
                    state === 'todo' ? 'bg-provecho-border' : 'bg-provecho-primary'
                  } ${state === 'current' ? 'ring-4 ring-provecho-light' : ''}`}
                />
                <span
                  className={`hidden sm:block text-xs font-semibold text-center ${
                    state === 'todo' ? 'text-provecho-muted' : 'text-provecho-primary'
                  }`}
                >
                  {label}
                  <span className="sr-only">{state === 'done' ? ' (done)' : state === 'current' ? ' (current)' : ''}</span>
                </span>
              </li>
            );
          })}
        </ol>

        {notice && (
          <p role="status" className="mb-5 flex items-center justify-between gap-3 rounded-2xl bg-provecho-light text-provecho-primaryDark px-4 py-3 text-sm font-medium">
            {notice}
            <button type="button" onClick={() => setNotice(null)} className="touch-target -my-3 -mr-2 flex items-center justify-center rounded-full" aria-label="Dismiss">
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </p>
        )}

        <div ref={panelRef} className="card p-6 sm:p-9 space-y-6 shadow-[0_24px_50px_rgba(28,36,31,0.06)]">
          <h1 ref={headingRef} tabIndex={-1} className="text-[clamp(1.9rem,3.6vw,2.6rem)] text-provecho-text outline-none">
            {STEP_TITLES[step - 1]}
          </h1>

          {step === 1 && (
            <div className="space-y-5">
              <div>
                <label htmlFor="title" className="block font-semibold mb-2">
                  Food name
                </label>
                <input
                  id="title"
                  className="field text-lg"
                  value={form.title}
                  onChange={(e) => set('title', e.target.value)}
                  placeholder="e.g. Vegetable biryani, chapatis, bread loaves"
                  autoComplete="off"
                  maxLength={160}
                />
              </div>
              <div>
                <label htmlFor="note" className="block font-semibold mb-2">
                  Short note <span className="font-normal text-provecho-muted">(optional)</span>
                </label>
                <input
                  id="note"
                  className="field"
                  value={form.note}
                  onChange={(e) => set('note', e.target.value)}
                  placeholder="e.g. Packed in sealed foil trays"
                  maxLength={200}
                />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <fieldset>
                <legend className="font-semibold mb-3">Type of food</legend>
                <div className="grid grid-cols-2 gap-3">
                  {CATEGORIES.map(({ slug, label, unit, Icon }) => {
                    const active = form.categorySlug === slug;
                    return (
                      <button
                        key={slug}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setForm((f) => ({ ...f, categorySlug: slug, unit }))}
                        className={`rounded-[20px] p-4 min-h-[6rem] text-left border-2 flex flex-col gap-2 transition-colors ${
                          active
                            ? 'border-provecho-primary bg-provecho-light'
                            : 'border-provecho-border bg-white hover:border-provecho-borderStrong'
                        }`}
                      >
                        <span className={`w-11 h-11 rounded-2xl flex items-center justify-center ${active ? 'bg-provecho-primary text-white' : 'bg-provecho-tint text-provecho-primary'}`}>
                          <Icon className="w-6 h-6" aria-hidden="true" />
                        </span>
                        <span className="font-bold">{label}</span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>
              <div>
                <p id="qty-label" className="font-semibold mb-3">
                  How much?
                </p>
                <div className="flex flex-wrap items-center gap-3" role="group" aria-labelledby="qty-label">
                  <button type="button" className="chip !px-5" onClick={() => set('quantity', Math.max(1, form.quantity - 5))} aria-label="Remove 5">
                    −5
                  </button>
                  <input
                    type="number"
                    min={1}
                    inputMode="numeric"
                    aria-label="Quantity"
                    ref={qtyRef}
                    className="field !w-28 text-center text-2xl font-bold"
                    value={form.quantity}
                    onChange={(e) => set('quantity', Math.max(0, Number(e.target.value) || 0))}
                  />
                  {[5, 10, 25].map((n) => (
                    <button key={n} type="button" className="chip !px-5" onClick={() => set('quantity', form.quantity + n)} aria-label={`Add ${n}`}>
                      +{n}
                    </button>
                  ))}
                  <label className="sr-only" htmlFor="unit">
                    Unit
                  </label>
                  <select id="unit" className="field !w-auto" value={form.unit} onChange={(e) => set('unit', e.target.value)}>
                    {UNITS.map((u) => (
                      <option key={u.value} value={u.value}>
                        {u.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-6">
              <fieldset>
                <legend className="font-semibold mb-3">When was it prepared?</legend>
                <div className="flex flex-wrap gap-2">
                  {PREPARED.map((p) => (
                    <button key={p.key} type="button" role="radio" aria-checked={form.preparedKey === p.key} className="chip" onClick={() => set('preparedKey', p.key)}>
                      {p.label}
                    </button>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend className="font-semibold mb-3">How long is it safe to eat?</legend>
                <div className="flex flex-wrap gap-2">
                  {SAFE.map((s) => (
                    <button
                      key={s.key}
                      type="button"
                      role="radio"
                      aria-checked={form.safeKey === s.key}
                      className="chip"
                      onClick={() => {
                        set('safeKey', s.key);
                        if (s.key === 'custom' && !form.customSafeUntil) set('customSafeUntil', toLocalInput(new Date(Date.now() + 4 * HOUR)));
                      }}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
                {form.safeKey === 'custom' && (
                  <div className="mt-4">
                    <label htmlFor="safeUntil" className="block font-semibold mb-2">
                      Safe to eat until
                    </label>
                    <input
                      id="safeUntil"
                      type="datetime-local"
                      className="field !w-auto"
                      value={form.customSafeUntil}
                      onChange={(e) => set('customSafeUntil', e.target.value)}
                    />
                  </div>
                )}
              </fieldset>
              {safeLabel && (
                <p className="rounded-2xl bg-provecho-accentTint text-provecho-accentText px-4 py-3 font-semibold">
                  Receivers will see: “Safe to eat until {safeLabel}”
                </p>
              )}
            </div>
          )}

          {step === 4 && (
            <div className="space-y-6">
              <fieldset>
                <legend className="font-semibold mb-3">How is it stored?</legend>
                <div className="flex flex-wrap gap-2">
                  {STORAGE.map(({ value, label, Icon }) => (
                    <button key={value} type="button" role="radio" aria-checked={form.storage === value} className="chip" onClick={() => set('storage', value)}>
                      <Icon className="w-4 h-4" aria-hidden="true" />
                      {label}
                    </button>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend className="font-semibold mb-3">Does it contain any of these?</legend>
                <div className="flex flex-wrap gap-2">
                  {ALLERGENS.map((a) => {
                    const on = form.allergens.includes(a.value);
                    return (
                      <button
                        key={a.value}
                        type="button"
                        aria-pressed={on}
                        className="chip"
                        onClick={() =>
                          setForm((f) => ({
                            ...f,
                            noAllergens: false,
                            allergens: on ? f.allergens.filter((x) => x !== a.value) : [...f.allergens, a.value],
                          }))
                        }
                      >
                        {a.label}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    aria-pressed={form.noAllergens}
                    className="chip"
                    onClick={() => setForm((f) => ({ ...f, noAllergens: !f.noAllergens, allergens: [] }))}
                  >
                    No Known Allergens
                  </button>
                </div>
              </fieldset>
              <button type="button" aria-pressed={form.vegetarian} className="chip" onClick={() => set('vegetarian', !form.vegetarian)}>
                {form.vegetarian ? <CheckCircle2 className="w-4 h-4" aria-hidden="true" /> : null}
                This food is vegetarian
              </button>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-5">
              <div className="flex items-start gap-3 rounded-2xl bg-provecho-light text-provecho-primaryDark px-4 py-4">
                <Lock className="w-5 h-5 mt-0.5 shrink-0" aria-hidden="true" />
                <p>
                  <strong>Privacy Protected:</strong> Your exact street address is shared only after you approve a verified
                  receiver.
                </p>
              </div>
              <div>
                <label htmlFor="addrSearch" className="block font-semibold mb-2">
                  Search for your place
                </label>
                <div className="flex gap-2">
                  <input
                    id="addrSearch"
                    className="field"
                    value={form.addressQuery}
                    onChange={(e) => set('addressQuery', e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        searchAddress();
                      }
                    }}
                    placeholder="Restaurant, landmark or street"
                    aria-describedby="addrSearch-note"
                  />
                  <button type="button" className="btn-primary !px-5 shrink-0" onClick={searchAddress} disabled={searching}>
                    {searching ? <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" /> : <Search className="w-5 h-5" aria-hidden="true" />}
                    <span className="hidden sm:inline">Search</span>
                    <span className="sr-only sm:hidden">Search</span>
                  </button>
                </div>
                <p id="addrSearch-note" className="mt-1.5 text-xs text-provecho-muted">
                  Search uses OpenStreetMap, so what you type here is sent to its Nominatim service.
                </p>
                {results.length > 0 && (
                  <ul className="mt-2 rounded-2xl border border-provecho-border bg-white divide-y divide-provecho-border overflow-hidden" aria-label="Matching places">
                    {results.map((r) => (
                      <li key={r.place_id}>
                        <button type="button" onClick={() => pickResult(r)} className="w-full text-left px-4 py-3 min-h-[3rem] hover:bg-provecho-tint text-sm">
                          {r.display_name}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <LocationPicker lat={form.lat} lng={form.lng} onChange={({ lat, lng }) => setForm((f) => ({ ...f, lat, lng }))} />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="area" className="block font-semibold mb-2">
                    Area name <span className="font-normal text-provecho-muted">(shown to everyone)</span>
                  </label>
                  <input id="area" className="field" value={form.approximateArea} onChange={(e) => set('approximateArea', e.target.value)} placeholder="e.g. Indiranagar" />
                </div>
                <div>
                  <label htmlFor="exact" className="block font-semibold mb-2">
                    Full pickup address <span className="font-normal text-provecho-muted">(private)</span>
                  </label>
                  <input id="exact" className="field" value={form.exactAddress} onChange={(e) => set('exactAddress', e.target.value)} placeholder="Door no, street, landmark" />
                </div>
              </div>
            </div>
          )}

          {step === 6 && (
            <div className="space-y-4">
              <label
                htmlFor="photo"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  onPhoto(e.dataTransfer.files?.[0]);
                }}
                className="relative flex flex-col items-center justify-center gap-3 min-h-[260px] rounded-[24px] border-2 border-dashed border-provecho-borderStrong bg-provecho-tint cursor-pointer overflow-hidden hover:border-provecho-primary focus-within:outline focus-within:outline-[3px] focus-within:outline-provecho-primary focus-within:outline-offset-[3px]"
              >
                {photo ? (
                  <img src={photo.url} alt="Preview of your food photo" className="absolute inset-0 w-full h-full object-cover" />
                ) : (
                  <>
                    <span className="w-16 h-16 rounded-full bg-provecho-primary text-white flex items-center justify-center">
                      <Camera className="w-8 h-8" aria-hidden="true" />
                    </span>
                    <span className="font-bold text-lg">Take or choose a photo</span>
                    <span className="text-sm text-provecho-muted">or drag a photo here. Optional, but it helps receivers.</span>
                  </>
                )}
                <input
                  id="photo"
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="sr-only"
                  onChange={(e) => onPhoto(e.target.files?.[0])}
                />
              </label>
              <p className="text-sm text-provecho-muted leading-relaxed">
                Photos are public. Show only the food: no people, faces, house numbers, vehicle plates or documents.
                Before upload we remove hidden data such as the location your camera saved in the photo.
              </p>
              {photo && (
                <button type="button" className="btn-secondary" onClick={() => setConfirmRemovePhoto(true)}>
                  Remove photo
                </button>
              )}
            </div>
          )}

          {step === 7 && (
            <div className="space-y-6">
              <p className="text-provecho-muted">This is exactly what verified receivers will see:</p>
              <div className="max-w-sm">
                <FoodCard listing={previewListing} preview headingLevel="h2" />
              </div>
              <label className="flex items-start gap-3 rounded-2xl border-2 border-provecho-border p-4 cursor-pointer has-[:checked]:border-provecho-primary has-[:checked]:bg-provecho-light">
                <input
                  type="checkbox"
                  className="mt-1 w-6 h-6 accent-[#176B45] shrink-0"
                  checked={form.safetyConfirmed}
                  onChange={(e) => set('safetyConfirmed', e.target.checked)}
                />
                <span>
                  <strong>I confirm this food is safe to eat.</strong> It was prepared and stored hygienically, and the
                  details above are correct.
                </span>
              </label>
              <p className="text-sm text-provecho-muted leading-relaxed">
                By publishing, you agree to the{' '}
                <Link href="/terms#donors" className="font-semibold text-provecho-primary underline underline-offset-2">
                  Terms of Use for donors
                </Link>
                . Everything above becomes public except your exact address and pickup instructions, which only the
                receiver you approve (and their volunteer) will see. See the{' '}
                <Link href="/privacy#sharing" className="font-semibold text-provecho-primary underline underline-offset-2">
                  Privacy Policy
                </Link>
                .
              </p>
              {submitError && (
                <p role="alert" className="rounded-2xl bg-red-50 border border-red-200 text-red-800 px-4 py-3 text-sm">
                  {submitError}
                </p>
              )}
              <button type="button" className="btn-primary w-full text-lg !min-h-[3.5rem]" onClick={publish} disabled={submitting}>
                {submitting ? <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" /> : <CheckCircle2 className="w-5 h-5" aria-hidden="true" />}
                {submitting ? 'Publishing…' : 'Publish Food Donation'}
              </button>
            </div>
          )}

          {stepError && (
            <p role="alert" className="rounded-2xl bg-red-50 border border-red-200 text-red-800 px-4 py-3 text-sm font-medium">
              {stepError}
            </p>
          )}

          <div className="flex items-center justify-between gap-3 pt-2 border-t border-provecho-border">
            <button
              type="button"
              onClick={() => goTo(step - 1)}
              disabled={step === 1}
              className="inline-flex items-center gap-1.5 min-h-[3rem] px-4 rounded-full font-semibold text-provecho-muted hover:text-provecho-text disabled:invisible"
            >
              <ChevronLeft className="w-5 h-5" aria-hidden="true" />
              Back
            </button>
            {step < TOTAL_STEPS && (
              <button type="button" onClick={() => goTo(step + 1)} className="btn-primary">
                {step === 6 && !photo ? 'Skip for now' : 'Continue'}
                <ChevronRight className="w-5 h-5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </main>
      <ConfirmDialog
        open={confirmRemovePhoto}
        tone="danger"
        title="Remove this photo?"
        body="Receivers will see a plain placeholder instead. You can add a new photo before publishing."
        confirmLabel="Remove photo"
        onConfirm={() => {
          if (photo) URL.revokeObjectURL(photo.url);
          setPhoto(null);
          setConfirmRemovePhoto(false);
        }}
        onCancel={() => setConfirmRemovePhoto(false)}
      />
      <Footer />
    </div>
  );
}
