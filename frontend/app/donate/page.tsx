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
  Soup,
  Cookie,
  Carrot,
  Milk,
  UtensilsCrossed,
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
import { apiRequest, isSignInRequired } from '@/services/api';
import { supabase } from '@/services/supabase';
import { prefersReducedMotion } from '@/lib/motion';
import { ALLERGEN_OPTIONS, BENGALURU_CENTRE, Listing } from '@/lib/listings';
import { DIET_TYPES, FOOD_FORMS, FRESHNESS, PACKING_STYLES } from '@/lib/donors';
import { stripImageMetadata } from '@/lib/image';
import { useApp } from '@/components/AppContext';
import { localeFor, tr, trf } from '@/services/i18n-labels';

const LocationPicker = dynamic(() => import('@/components/LocationPicker').then((m) => m.LocationPicker), {
  ssr: false,
  loading: () => <div className="h-72 rounded-[20px] bg-provecho-light animate-pulse" />,
});

const TOTAL_STEPS = 7;
const DRAFT_KEY = 'provecho:donate-draft';
const HOUR = 3600_000;

// The photo comes first: snapping the food is the quickest way to start, and the rest
// of the form is filled in around it (the photo stays in view on the next steps).
const STEP_TITLES = [
  'Start with a photo of the food',
  'What food are you sharing?',
  'How much is there?',
  'When was it made, and how long is it safe?',
  'Storage and allergens',
  'Where should it be picked up?',
  'Check and publish',
];
const STEP_SHORT = ['Photo', 'Food', 'Amount', 'Freshness', 'Safety', 'Pickup', 'Review'];
const PHOTO_STEP = 1;
/** Steps with required fields, checked again before publishing. */
const FIRST_FORM_STEP = 2;
const LAST_FORM_STEP = 6;
/** Saved drafts from before the photo moved to the front used the old step numbers. */
const DRAFT_VERSION = 2;
const OLD_TO_NEW_STEP: Record<number, number> = { 1: 2, 2: 3, 3: 4, 4: 5, 5: 6, 6: 1, 7: 7 };

const CATEGORIES = [
  { slug: 'cooked-meals', label: 'Meals', unit: 'portions', form: 'cooked', Icon: Utensils },
  { slug: 'rice-dishes', label: 'Rice dishes', unit: 'portions', form: 'cooked', Icon: Soup },
  { slug: 'snacks', label: 'Snacks & sweets', unit: 'packets', form: 'cooked', Icon: Cookie },
  { slug: 'bakery-bread', label: 'Bakery', unit: 'packets', form: 'packaged', Icon: Croissant },
  { slug: 'fruits', label: 'Fruits', unit: 'kg', form: 'raw', Icon: Apple },
  { slug: 'vegetables', label: 'Vegetables', unit: 'kg', form: 'raw', Icon: Carrot },
  { slug: 'dairy-beverages', label: 'Dairy', unit: 'liters', form: 'packaged', Icon: Milk },
  { slug: 'packaged-grains', label: 'Packaged food', unit: 'packets', form: 'packaged', Icon: Package },
  { slug: 'other-food', label: 'Other', unit: 'portions', form: '', Icon: UtensilsCrossed },
] as const;

/** Bump with the backend's CURRENT_DECLARATION_VERSION when the wording below changes. */
const DECLARATION_VERSION = '2026-12';

const PACKAGING = [
  { value: 'sealed_food_grade', label: 'Sealed food-grade containers' },
  { value: 'covered_container', label: 'Covered containers' },
  { value: 'original_retail_pack', label: 'Original shop packaging' },
  { value: 'open_bulk', label: 'Open vessels (bring containers)' },
];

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
  { key: 'custom', label: 'Other time', hoursAgo: 0 },
] as const;

const SAFE = [
  { key: '3h', label: 'Next 3 hours', hours: 3 },
  { key: '6h', label: 'Next 6 hours', hours: 6 },
  { key: 'custom', label: 'Custom time', hours: 0 },
] as const;

// Fruit isn't "prepared": ask when it was picked or bought, and count in days.
const RECEIVED = [
  { key: 'today', label: 'Today', hoursAgo: 0 },
  { key: 'yesterday', label: 'Yesterday', hoursAgo: 24 },
  { key: '2-3d', label: '2 to 3 days ago', hoursAgo: 60 },
  { key: 'custom', label: 'Other date', hoursAgo: 0 },
] as const;

const GOOD_FOR = [
  { key: '12h', label: 'Today only', hours: 12 },
  { key: '2d', label: '2 days', hours: 48 },
  { key: '4d', label: '4 days', hours: 96 },
  { key: 'custom', label: 'Custom date', hours: 0 },
] as const;

/** Only fruit gets the freshness questions; everything else is asked when it was prepared. */
const FRESHNESS_CATEGORY = 'fruits';

/** Switching into or out of Fruits swaps the time questions, so reset their answers. */
function withCategory(f: DraftForm, next: Partial<DraftForm>): DraftForm {
  const n = { ...f, ...next };
  const wasFruit = f.categorySlug === FRESHNESS_CATEGORY;
  const isFruit = n.categorySlug === FRESHNESS_CATEGORY;
  if (wasFruit === isFruit) return n;
  return isFruit
    ? { ...n, preparedKey: 'today', safeKey: '2d', freshness: '' }
    : { ...n, preparedKey: 'now', safeKey: '3h', freshness: '' };
}

/** The "good for" choice that matches a freshness level. */
const GOOD_FOR_BY_FRESHNESS: Record<string, DraftForm['safeKey']> = { fresh: '4d', ripe: '2d', very_ripe: '12h' };

const STORAGE = [
  { value: 'hot_held', label: 'Hot', Icon: Flame },
  { value: 'room_temperature', label: 'Room Temperature', Icon: Thermometer },
  { value: 'refrigerated', label: 'Refrigerated', Icon: Snowflake },
];

const ALLERGENS = ALLERGEN_OPTIONS;

interface DraftForm {
  title: string;
  note: string;
  categorySlug: string;
  quantity: number;
  unit: string;
  preparedKey: (typeof PREPARED)[number]['key'] | (typeof RECEIVED)[number]['key'];
  customPreparedAt: string;
  safeKey: (typeof SAFE)[number]['key'] | (typeof GOOD_FOR)[number]['key'];
  /** Raw food only: fresh, ripe or very ripe. */
  freshness: string;
  customSafeUntil: string;
  /** Legacy drafts only; replaced by dietType. */
  vegetarian?: boolean;
  dietType: string;
  foodForm: string;
  packingStyle: string;
  packaging: string;
  servings: number | '';
  pickupKey: 'until_safe' | 'custom';
  pickupStart: string;
  pickupEnd: string;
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
  customPreparedAt: '',
  safeKey: '3h',
  customSafeUntil: '',
  freshness: '',
  dietType: '',
  foodForm: 'cooked',
  packingStyle: '',
  packaging: 'sealed_food_grade',
  servings: '',
  pickupKey: 'until_safe',
  pickupStart: '',
  pickupEnd: '',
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
  const { lang } = useApp();
  /** Texts in this file are English keys; tr() looks up the Kannada or Hindi wording. */
  const T = (s: string) => tr(lang, s);
  const [step, setStep] = useState(1);
  const [form, setForm] = useState<DraftForm>(EMPTY);
  const [startedAt, setStartedAt] = useState(() => Date.now());
  /** The photo as it will be uploaded: already re-drawn without hidden data (see stripImageMetadata). */
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [preparingPhoto, setPreparingPhoto] = useState(false);
  const [confirmRemovePhoto, setConfirmRemovePhoto] = useState(false);
  const [stepError, setStepError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<{ photoSkipped: boolean } | null>(null);
  const [categoryIds, setCategoryIds] = useState<Record<string, string>>({});
  const [donor, setDonor] = useState<any>(null);
  const donorName: string | null = donor?.display_name ?? null;
  const donorVerified = donor?.trust === 'verified';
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
        const restored = { ...EMPTY, ...saved.form };
        if (saved.form?.vegetarian && !restored.dietType) restored.dietType = 'vegetarian';
        if (restored.categorySlug === 'fresh-produce') restored.categorySlug = 'vegetables';
        setForm(restored);
        if (saved.step) {
          const savedStep = saved.v === DRAFT_VERSION ? saved.step : OLD_TO_NEW_STEP[saved.step] ?? 1;
          setStep(Math.min(Math.max(1, savedStep), TOTAL_STEPS));
        }
        setNotice(T('We restored your saved draft.'));
      }
    } catch {
      /* ignore */
    }
    apiRequest<any[]>('/listings/categories')
      .then((rows) => setCategoryIds(Object.fromEntries(rows.map((r) => [r.slug, r.id]))))
      .catch(() => {});
    apiRequest<any>('/donors/me').then(setDonor).catch(() => setDonor(null));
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
    if (form.preparedKey === 'custom') return form.customPreparedAt ? new Date(form.customPreparedAt) : new Date(NaN);
    const h = [...PREPARED, ...RECEIVED].find((p) => p.key === form.preparedKey)?.hoursAgo ?? 0;
    return new Date(startedAt - h * HOUR);
  }, [form.preparedKey, form.customPreparedAt, startedAt]);

  const pickupWindow = useMemo(() => {
    if (form.pickupKey !== 'custom') return { start: null as Date | null, end: null as Date | null };
    return {
      start: form.pickupStart ? new Date(form.pickupStart) : null,
      end: form.pickupEnd ? new Date(form.pickupEnd) : null,
    };
  }, [form.pickupKey, form.pickupStart, form.pickupEnd]);

  const safeUntil = useMemo(() => {
    if (form.safeKey === 'custom') return form.customSafeUntil ? new Date(form.customSafeUntil) : null;
    const h = [...SAFE, ...GOOD_FOR].find((s) => s.key === form.safeKey)?.hours ?? 3;
    return new Date(startedAt + h * HOUR);
  }, [form.safeKey, form.customSafeUntil, startedAt]);

  // Fruit is judged by freshness, not by when it was "prepared".
  const isFruit = form.categorySlug === FRESHNESS_CATEGORY;

  const validate = (s: number): string | null => {
    switch (s) {
      case 2:
        return form.title.trim().length < 3 ? T('Please tell us the name of the food.') : null;
      case 3:
        if (!form.foodForm) return T('Please say whether the food is cooked, raw or packaged.');
        return form.quantity < 1 ? T('Please add how much food there is.') : null;
      case 4:
        if (isFruit && !form.freshness) return T('Please say how fresh it is.');
        if (Number.isNaN(preparedAt.getTime()))
          return T(isFruit ? 'Please choose when it was picked or bought.' : 'Please choose when the food was prepared.');
        if (preparedAt.getTime() > Date.now() + 5 * 60_000) return T('The preparation time can’t be in the future.');
        if (!safeUntil || Number.isNaN(safeUntil.getTime())) return T('Please choose until when the food is safe to eat.');
        if (safeUntil.getTime() <= Date.now()) return T('The safe-to-eat time must be later than now.');
        if (safeUntil.getTime() <= preparedAt.getTime()) return T('The safe-to-eat time must be after it was prepared.');
        if (form.pickupKey === 'custom') {
          const { start, end } = pickupWindow;
          if (!end) return T('Please choose until when the food can be picked up.');
          if (start && end.getTime() <= start.getTime()) return T('The pickup time must end after it starts.');
          if (end.getTime() > safeUntil.getTime()) return T('Pickup must finish by the safe-to-eat time.');
          if (end.getTime() <= Date.now()) return T('The pickup time must end later than now.');
        }
        return null;
      case 5:
        if (!form.dietType) return T('Please choose vegetarian, vegan, contains egg or non-vegetarian.');
        if (!form.storage) return T('Please choose how the food is stored.');
        if (!form.noAllergens && form.allergens.length === 0)
          return T('Please choose any allergens, or "None of these".');
        return null;
      case 6:
        if (!form.exactAddress.trim()) return T('Please add the pickup address.');
        if (!form.approximateArea.trim()) return T('Please add the area name, for example Indiranagar.');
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
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ v: DRAFT_VERSION, form, step }));
      setNotice(T('Draft saved on this device. You can come back and finish later.'));
    } catch {
      setNotice(T('Could not save the draft on this device.'));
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
      if (rows.length === 0) setStepError(T('No places found. Try a landmark or street name, or drag the pin on the map.'));
      else setStepError(null);
    } catch {
      setStepError(T('Address search is not available right now. You can drag the pin on the map instead.'));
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

  const onPhoto = async (file?: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setStepError(T('Please choose a photo (JPG or PNG).'));
      return;
    }
    setStepError(null);
    setPreparingPhoto(true);
    // Re-draw the photo straight away, so the preview shows exactly what will be uploaded
    // (upright, without the camera's hidden location data) and a photo the browser
    // can't read is caught now rather than at publish time.
    // WebP is about a third smaller than JPEG at the same quality, so listings load faster.
    const clean = await stripImageMetadata(file, 1600, 0.82, 'image/webp');
    setPreparingPhoto(false);
    if (!clean) {
      setStepError(T('This photo could not be opened. Please try another one.'));
      return;
    }
    setPhoto((prev) => {
      if (prev) URL.revokeObjectURL(prev.url);
      return { blob: clean, url: URL.createObjectURL(clean) };
    });
  };

  const previewListing: Listing = {
    id: 'preview',
    title: form.title || T('Your food'),
    availableQuantity: form.quantity,
    quantityUnit: form.unit,
    approximateArea: form.approximateArea || T('Your area'),
    city: form.city,
    preparedAt: preparedAt.toISOString(),
    safeUntil: (safeUntil ?? new Date(Date.now() + 3 * HOUR)).toISOString(),
    categoryName: T(CATEGORIES.find((c) => c.slug === form.categorySlug)?.label ?? ''),
    imageUrl: photo?.url,
    dietaryTags: [],
    dietType: form.dietType || null,
    foodForm: form.foodForm || null,
    freshness: isFruit ? form.freshness || null : null,
    donorOrgName: donorName ?? undefined,
    donorVerified: donorVerified,
    allergens: form.noAllergens ? [] : form.allergens,
    storageMethod: form.storage || undefined,
  };

  const uploadPhoto = async (): Promise<string | null> => {
    if (!photo || !supabase) return null;
    try {
      // photo.blob is already the re-drawn copy: never upload the original, which can hold the
      // camera's GPS position (the donor's exact address).
      const clean = photo.blob;
      const type = clean.type === 'image/webp' ? 'image/webp' : 'image/jpeg';
      const path = `listings/${Date.now()}-${Math.random().toString(36).slice(2)}.${type === 'image/webp' ? 'webp' : 'jpg'}`;
      const { error } = await supabase.storage
        .from('food-photos')
        .upload(path, clean, { upsert: false, contentType: type });
      if (error) return null;
      return supabase.storage.from('food-photos').getPublicUrl(path).data.publicUrl;
    } catch {
      return null;
    }
  };

  const publish = async () => {
    setSubmitError(null);
    if (!form.safetyConfirmed) {
      setSubmitError(T('Please confirm the food safety check before publishing.'));
      return;
    }
    for (let s = FIRST_FORM_STEP; s <= LAST_FORM_STEP; s++) {
      const err = validate(s);
      if (err) {
        setSubmitError(trf(lang, 'Step {n}: {message}', { n: s, message: err }));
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
          dietaryTags: [],
          dietType: form.dietType,
          foodForm: form.foodForm,
          freshness: isFruit ? form.freshness : undefined,
          packingStyle: form.packingStyle || undefined,
          servingsEstimate: form.unit !== 'portions' && form.servings ? Number(form.servings) : undefined,
          pickupWindowStart: pickupWindow.start?.toISOString(),
          pickupWindowEnd: pickupWindow.end?.toISOString(),
          storageMethod: form.storage,
          allergens: form.noAllergens ? [] : form.allergens,
          packagingCondition: form.packaging,
          donorSafetyConfirmed: true,
          declarationVersion: DECLARATION_VERSION,
          isDraft: false,
        }),
      });
      localStorage.removeItem(DRAFT_KEY);
      setSubmitted({ photoSkipped: Boolean(photo && !imageUrl) });
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    } catch (err: any) {
      setSubmitError(
        err.message === 'Failed to fetch'
          ? T('We could not reach Provecho. Check your connection and try again. Your draft is still here.')
          : isSignInRequired(err)
            ? T('You need to be signed in as a donor to publish.')
            : /paused on your account|donor profile|open donations|could not be verified/.test(err.message || '')
            ? err.message
            : `${err.message || T('Could not publish.')} ${T('You need to be signed in as a donor to publish.')}`,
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
            <h1 className="text-[2rem] text-provecho-text">{T('Thank you. Your food is listed.')}</h1>
            <p className="inline-flex rounded-full bg-provecho-light text-provecho-primaryDark px-4 py-2 font-bold">
              {trf(lang, 'You shared {qty} {unit} of {title}', { qty: form.quantity, unit: T(UNITS.find((u) => u.value === form.unit)?.label ?? form.unit).toLowerCase(), title: form.title.trim() })}
            </p>
            <p className="text-provecho-muted">
              {T('Verified food receivers nearby can now see it and send a request. You choose who collects it.')}
            </p>
            {submitted.photoSkipped && (
              <p className="text-sm rounded-2xl bg-provecho-accentTint text-provecho-accentText px-4 py-3">
                {T('Your photo could not be uploaded, so the listing was published without it.')}
              </p>
            )}
            <div className="flex flex-col gap-3 pt-2">
              <Link href="/dashboard/donor" className="btn-primary w-full">
                {T('Go to my donations')}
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
                {T('Donate more food')}
              </button>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  // Raw food lasts days, so show the date too.
  const safeLabel = safeUntil && !Number.isNaN(safeUntil.getTime())
    ? isFruit
      ? safeUntil.toLocaleString(localeFor(lang), { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
      : safeUntil.toLocaleTimeString(localeFor(lang), { hour: 'numeric', minute: '2-digit' })
    : null;

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 w-full max-w-3xl mx-auto px-[4%] pt-10 pb-10">
        {/* Progress header */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <p className="font-bold text-provecho-muted" aria-live="polite">
            {T('Donate Food')} <span aria-hidden="true">·</span> {trf(lang, 'Step {step} of {total}', { step, total: TOTAL_STEPS })}
          </p>
          <button type="button" onClick={saveDraft} className="btn-secondary !py-2 !px-5 !min-h-[3rem]">
            <Save className="w-4 h-4" aria-hidden="true" />
            {T('Save Draft')}
          </button>
        </div>
        <ol className="grid grid-cols-7 gap-1.5 mb-8" aria-label={T('Donation steps')}>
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
                  {T(label)}
                  <span className="sr-only">{state === 'done' ? T(' (done)') : state === 'current' ? T(' (current)') : ''}</span>
                </span>
              </li>
            );
          })}
        </ol>

        {donor?.trust === 'profile_incomplete' && (
          <div role="status" className="mb-4 rounded-2xl bg-provecho-accentTint text-provecho-accentText px-4 py-3 text-sm">
            <strong>{T('Before you publish:')}</strong> {T('finish your')}{' '}
            <Link href="/dashboard/donor/profile" className="font-semibold underline">{T('donor profile')}</Link>{' '}
            {T('so receivers know who is sharing the food. You can fill this form in first; it is saved on this device.')}
          </div>
        )}
        {notice && (
          <p role="status" className="mb-5 flex items-center justify-between gap-3 rounded-2xl bg-provecho-light text-provecho-primaryDark px-4 py-3 text-sm font-medium">
            {T(notice)}
            <button type="button" onClick={() => setNotice(null)} className="touch-target -my-3 -mr-2 flex items-center justify-center rounded-full" aria-label={T('Dismiss')}>
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </p>
        )}

        <div ref={panelRef} className="card p-6 sm:p-9 space-y-6 shadow-[0_24px_50px_rgba(28,36,31,0.06)]">
          <div className="flex items-start justify-between gap-4">
            <h1 ref={headingRef} tabIndex={-1} className="text-[clamp(1.9rem,3.6vw,2.6rem)] text-provecho-text outline-none">
              {T(step === 4 && isFruit ? 'How fresh is it, and how long will it stay good?' : STEP_TITLES[step - 1])}
            </h1>
            {photo && step !== PHOTO_STEP && step !== TOTAL_STEPS && (
              <button
                type="button"
                onClick={() => goTo(PHOTO_STEP)}
                className="shrink-0 w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden ring-2 ring-provecho-border hover:ring-provecho-primary"
                aria-label={T('Your food photo. Change photo')}
                title={T('Change photo')}
              >
                <img src={photo.url} alt="" className="w-full h-full object-cover" />
              </button>
            )}
          </div>

          {step === PHOTO_STEP && (
            <div className="space-y-4">
              <label
                htmlFor="photo-pick"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  onPhoto(e.dataTransfer.files?.[0]);
                }}
                className="relative flex flex-col items-center justify-center gap-3 min-h-[280px] rounded-[24px] border-2 border-dashed border-provecho-borderStrong bg-provecho-tint cursor-pointer overflow-hidden hover:border-provecho-primary focus-within:outline focus-within:outline-[3px] focus-within:outline-provecho-primary focus-within:outline-offset-[3px]"
              >
                {photo ? (
                  <img src={photo.url} alt={T('Preview of your food photo')} className="absolute inset-0 w-full h-full object-cover" />
                ) : (
                  <>
                    <span className="w-16 h-16 rounded-full bg-provecho-primary text-white flex items-center justify-center">
                      <Camera className="w-8 h-8" aria-hidden="true" />
                    </span>
                    <span className="font-bold text-lg">{T('Snap the food to get started')}</span>
                    <span className="text-sm text-provecho-muted text-center px-6">
                      {T('Tap here to choose a photo, or drag one in. A photo helps receivers decide quickly.')}
                    </span>
                  </>
                )}
                {/* Gallery or files: no `capture`, so phones offer both the camera and saved photos. */}
                <input
                  id="photo-pick"
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => {
                    onPhoto(e.target.files?.[0]);
                    e.target.value = ''; // so picking the same photo again still works
                  }}
                />
              </label>
              <div className="flex flex-wrap gap-3">
                {/* Opens the back camera straight away on phones; on computers it acts like the picker above. */}
                <label htmlFor="photo-camera" className="btn-primary cursor-pointer focus-within:outline focus-within:outline-[3px] focus-within:outline-provecho-primary focus-within:outline-offset-[3px]">
                  <Camera className="w-5 h-5" aria-hidden="true" />
                  {photo ? T('Retake photo') : T('Take a photo')}
                  <input
                    id="photo-camera"
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="sr-only"
                    onChange={(e) => {
                    onPhoto(e.target.files?.[0]);
                    e.target.value = ''; // so picking the same photo again still works
                  }}
                  />
                </label>
                {photo && (
                  <button type="button" className="btn-secondary" onClick={() => setConfirmRemovePhoto(true)}>
                    {T('Remove photo')}
                  </button>
                )}
              </div>
              {preparingPhoto && (
                <p role="status" className="flex items-center gap-2 text-sm text-provecho-muted">
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  {T('Preparing your photo…')}
                </p>
              )}
              <p className="text-sm text-provecho-muted leading-relaxed">
                {T('Photos are public. Show only the food: no people, faces, house numbers, vehicle plates or documents. Before upload we remove hidden data such as the location your camera saved in the photo. No photo to hand? Skip this step; you can come back to it before you publish.')}
              </p>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div>
                <label htmlFor="title" className="block font-semibold mb-2">
                  {T('Food name')}
                </label>
                <input
                  id="title"
                  className="field text-lg"
                  value={form.title}
                  onChange={(e) => set('title', e.target.value)}
                  placeholder={T('e.g. Vegetable biryani, chapatis, bread loaves')}
                  autoComplete="off"
                  maxLength={160}
                />
              </div>
              <div>
                <label htmlFor="note" className="block font-semibold mb-2">
                  {T('Short note')} <span className="font-normal text-provecho-muted">{T('(optional)')}</span>
                </label>
                <input
                  id="note"
                  className="field"
                  value={form.note}
                  onChange={(e) => set('note', e.target.value)}
                  placeholder={T('e.g. Packed in sealed foil trays')}
                  maxLength={200}
                />
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-6">
              <fieldset>
                <legend className="font-semibold mb-3">{T('Type of food')}</legend>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {CATEGORIES.map(({ slug, label, unit, form: foodForm, Icon }) => {
                    const active = form.categorySlug === slug;
                    return (
                      <button
                        key={slug}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setForm((f) => withCategory(f, { categorySlug: slug, unit, foodForm: foodForm || f.foodForm }))}
                        className={`rounded-[20px] p-4 min-h-[6rem] text-left border-2 flex flex-col gap-2 transition-colors ${
                          active
                            ? 'border-provecho-primary bg-provecho-light'
                            : 'border-provecho-border bg-white hover:border-provecho-borderStrong'
                        }`}
                      >
                        <span className={`w-11 h-11 rounded-2xl flex items-center justify-center ${active ? 'bg-provecho-primary text-white' : 'bg-provecho-tint text-provecho-primary'}`}>
                          <Icon className="w-6 h-6" aria-hidden="true" />
                        </span>
                        <span className="font-bold">{T(label)}</span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>
              <fieldset>
                <legend className="font-semibold mb-3">{T('Is it cooked, raw or packaged?')}</legend>
                <div className="flex flex-wrap gap-2">
                  {FOOD_FORMS.map((f) => (
                    <button key={f.value} type="button" role="radio" aria-checked={form.foodForm === f.value} className="chip" onClick={() => set('foodForm', f.value)}>
                      {T(f.label)}
                    </button>
                  ))}
                </div>
              </fieldset>
              <div>
                <p id="qty-label" className="font-semibold mb-3">
                  {T('How much?')}
                </p>
                <div className="flex flex-wrap items-center gap-3" role="group" aria-labelledby="qty-label">
                  <button type="button" className="chip !px-5" onClick={() => set('quantity', Math.max(1, form.quantity - 5))} aria-label={T('Remove 5')}>
                    −5
                  </button>
                  <input
                    type="number"
                    min={1}
                    inputMode="numeric"
                    aria-label={T('Quantity')}
                    ref={qtyRef}
                    className="field !w-28 text-center text-2xl font-bold"
                    value={form.quantity}
                    onChange={(e) => set('quantity', Math.max(0, Number(e.target.value) || 0))}
                  />
                  {[5, 10, 25].map((n) => (
                    <button key={n} type="button" className="chip !px-5" onClick={() => set('quantity', form.quantity + n)} aria-label={trf(lang, 'Add {n}', { n })}>
                      +{n}
                    </button>
                  ))}
                  <label className="sr-only" htmlFor="unit">
                    {T('Unit')}
                  </label>
                  <select id="unit" className="field !w-auto" value={form.unit} onChange={(e) => set('unit', e.target.value)}>
                    {UNITS.map((u) => (
                      <option key={u.value} value={u.value}>
                        {T(u.label)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              {form.unit !== 'portions' && (
                <div>
                  <label htmlFor="servings" className="block font-semibold mb-2">
                    {T('About how many people can it feed?')} <span className="font-normal text-provecho-muted">{T('(optional)')}</span>
                  </label>
                  <input
                    id="servings"
                    type="number"
                    min={1}
                    inputMode="numeric"
                    className="field !w-36"
                    value={form.servings}
                    onChange={(e) => set('servings', e.target.value === '' ? '' : Math.max(1, Math.floor(Number(e.target.value) || 1)))}
                  />
                </div>
              )}
            </div>
          )}

          {step === 4 && (
            <div className="space-y-6">
              {isFruit && (
                <fieldset>
                  <legend className="font-semibold mb-1">{T('How fresh is it?')}</legend>
                  <p className="text-sm text-provecho-muted mb-3">{T('Receivers use this to judge the fruit.')}</p>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {FRESHNESS.map((fr) => (
                      <button
                        key={fr.value}
                        type="button"
                        role="radio"
                        aria-checked={form.freshness === fr.value}
                        className={`text-left rounded-2xl border-2 px-4 py-3 transition-colors ${
                          form.freshness === fr.value
                            ? 'border-provecho-primary bg-provecho-light'
                            : 'border-provecho-border bg-[var(--surface-card)] hover:border-provecho-primary/50'
                        }`}
                        onClick={() => setForm((f) => ({ ...f, freshness: fr.value, safeKey: GOOD_FOR_BY_FRESHNESS[fr.value] ?? f.safeKey }))}
                      >
                        <span className="block font-bold">{T(fr.label)}</span>
                        <span className="block text-sm text-provecho-muted">{T(fr.hint)}</span>
                      </button>
                    ))}
                  </div>
                </fieldset>
              )}
              <fieldset>
                <legend className="font-semibold mb-3">{T(isFruit ? 'When was it picked or bought?' : 'When was it prepared?')}</legend>
                <div className="flex flex-wrap gap-2">
                  {(isFruit ? RECEIVED : PREPARED).map((p) => (
                    <button
                      key={p.key}
                      type="button"
                      role="radio"
                      aria-checked={form.preparedKey === p.key}
                      className="chip"
                      onClick={() => {
                        set('preparedKey', p.key);
                        if (p.key === 'custom' && !form.customPreparedAt) set('customPreparedAt', toLocalInput(new Date(Date.now() - 3 * HOUR)));
                      }}
                    >
                      {T(p.label)}
                    </button>
                  ))}
                </div>
                {form.preparedKey === 'custom' && (
                  <div className="mt-4">
                    <label htmlFor="preparedAt" className="block font-semibold mb-2">
                      {T(isFruit ? 'Picked or bought on' : 'Prepared at')}
                    </label>
                    <input
                      id="preparedAt"
                      type="datetime-local"
                      className="field !w-auto"
                      value={form.customPreparedAt}
                      max={toLocalInput(new Date())}
                      onChange={(e) => set('customPreparedAt', e.target.value)}
                    />
                  </div>
                )}
              </fieldset>
              <fieldset>
                <legend className="font-semibold mb-3">{T(isFruit ? 'How long will it stay good?' : 'How long is it safe to eat?')}</legend>
                <div className="flex flex-wrap gap-2">
                  {(isFruit ? GOOD_FOR : SAFE).map((s) => (
                    <button
                      key={s.key}
                      type="button"
                      role="radio"
                      aria-checked={form.safeKey === s.key}
                      className="chip"
                      onClick={() => {
                        set('safeKey', s.key);
                        if (s.key === 'custom' && !form.customSafeUntil)
                          set('customSafeUntil', toLocalInput(new Date(Date.now() + (isFruit ? 48 : 4) * HOUR)));
                      }}
                    >
                      {T(s.label)}
                    </button>
                  ))}
                </div>
                {form.safeKey === 'custom' && (
                  <div className="mt-4">
                    <label htmlFor="safeUntil" className="block font-semibold mb-2">
                      {T(isFruit ? 'Good until' : 'Safe to eat until')}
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
                  {isFruit
                    ? trf(lang, 'Receivers will see: “Good until {time}”', { time: safeLabel })
                    : trf(lang, 'Receivers will see: “Safe to eat until {time}”', { time: safeLabel })}
                </p>
              )}
              <fieldset>
                <legend className="font-semibold mb-3">{T('When can it be picked up?')}</legend>
                <div className="flex flex-wrap gap-2">
                  <button type="button" role="radio" aria-checked={form.pickupKey === 'until_safe'} className="chip" onClick={() => set('pickupKey', 'until_safe')}>
                    {T('Any time until then')}
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={form.pickupKey === 'custom'}
                    className="chip"
                    onClick={() => {
                      setForm((f) => ({
                        ...f,
                        pickupKey: 'custom',
                        pickupStart: f.pickupStart || toLocalInput(new Date()),
                        pickupEnd: f.pickupEnd || (safeUntil && !Number.isNaN(safeUntil.getTime()) ? toLocalInput(safeUntil) : ''),
                      }));
                    }}
                  >
                    {T('Set a pickup window')}
                  </button>
                </div>
                {form.pickupKey === 'custom' && (
                  <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="pickupStart" className="block font-semibold mb-2">{T('From')}</label>
                      <input id="pickupStart" type="datetime-local" className="field" value={form.pickupStart} onChange={(e) => set('pickupStart', e.target.value)} />
                    </div>
                    <div>
                      <label htmlFor="pickupEnd" className="block font-semibold mb-2">{T('Until')}</label>
                      <input id="pickupEnd" type="datetime-local" className="field" value={form.pickupEnd} onChange={(e) => set('pickupEnd', e.target.value)} />
                    </div>
                    <p className="sm:col-span-2 text-sm text-provecho-muted">
                      {T('Requests close when the pickup window ends, even if the food is still safe.')}
                    </p>
                  </div>
                )}
              </fieldset>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-6">
              <fieldset>
                <legend className="font-semibold mb-3">{T('Vegetarian or not?')}</legend>
                <div className="flex flex-wrap gap-2">
                  {DIET_TYPES.map((d) => (
                    <button key={d.value} type="button" role="radio" aria-checked={form.dietType === d.value} className="chip" onClick={() => set('dietType', d.value)}>
                      {T(d.label)}
                    </button>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend className="font-semibold mb-3">{T('How is it stored?')}</legend>
                <div className="flex flex-wrap gap-2">
                  {STORAGE.map(({ value, label, Icon }) => (
                    <button key={value} type="button" role="radio" aria-checked={form.storage === value} className="chip" onClick={() => set('storage', value)}>
                      <Icon className="w-4 h-4" aria-hidden="true" />
                      {T(label)}
                    </button>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend className="font-semibold mb-3">{T('Does it contain any of these?')}</legend>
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
                        {T(a.label)}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    aria-pressed={form.noAllergens}
                    className="chip"
                    onClick={() => setForm((f) => ({ ...f, noAllergens: !f.noAllergens, allergens: [] }))}
                  >
                    {T('None of these')}
                  </button>
                </div>
                <p className="mt-2 text-sm text-provecho-muted">
                  {T('Receivers will see “No allergens declared”, never “allergen-free”. If you are not sure, choose the allergens it may contain.')}
                </p>
              </fieldset>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="packaging" className="block font-semibold mb-2">{T('Packaging')}</label>
                  <select id="packaging" className="field" value={form.packaging} onChange={(e) => set('packaging', e.target.value)}>
                    {PACKAGING.map((p) => (
                      <option key={p.value} value={p.value}>{T(p.label)}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="packing" className="block font-semibold mb-2">
                    {T('Packed as')} <span className="font-normal text-provecho-muted">{T('(optional)')}</span>
                  </label>
                  <select id="packing" className="field" value={form.packingStyle} onChange={(e) => set('packingStyle', e.target.value)}>
                    <option value="">{T('Not sure')}</option>
                    {PACKING_STYLES.map((p) => (
                      <option key={p.value} value={p.value}>{T(p.label)}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {step === 6 && (
            <div className="space-y-5">
              <div className="flex items-start gap-3 rounded-2xl bg-provecho-light text-provecho-primaryDark px-4 py-4">
                <Lock className="w-5 h-5 mt-0.5 shrink-0" aria-hidden="true" />
                <p>
                  <strong>{T('Privacy Protected:')}</strong> {T('Your exact street address is shared only after you approve a verified receiver.')}
                </p>
              </div>
              <div>
                <label htmlFor="addrSearch" className="block font-semibold mb-2">
                  {T('Search for your place')}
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
                    placeholder={T('Restaurant, landmark or street')}
                    aria-describedby="addrSearch-note"
                  />
                  <button type="button" className="btn-primary !px-5 shrink-0" onClick={searchAddress} disabled={searching}>
                    {searching ? <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" /> : <Search className="w-5 h-5" aria-hidden="true" />}
                    <span className="hidden sm:inline">{T('Search')}</span>
                    <span className="sr-only sm:hidden">{T('Search')}</span>
                  </button>
                </div>
                <p id="addrSearch-note" className="mt-1.5 text-xs text-provecho-muted">
                  {T('Search uses OpenStreetMap, so what you type here is sent to its Nominatim service.')}
                </p>
                {results.length > 0 && (
                  <ul className="mt-2 rounded-2xl border border-provecho-border bg-white divide-y divide-provecho-border overflow-hidden" aria-label={T('Matching places')}>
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
                    {T('Area name')} <span className="font-normal text-provecho-muted">{T('(shown to everyone)')}</span>
                  </label>
                  <input id="area" className="field" value={form.approximateArea} onChange={(e) => set('approximateArea', e.target.value)} placeholder={T('e.g. Indiranagar')} />
                </div>
                <div>
                  <label htmlFor="exact" className="block font-semibold mb-2">
                    {T('Full pickup address')} <span className="font-normal text-provecho-muted">{T('(private)')}</span>
                  </label>
                  <input id="exact" className="field" value={form.exactAddress} onChange={(e) => set('exactAddress', e.target.value)} placeholder={T('Door no, street, landmark')} />
                </div>
              </div>
            </div>
          )}

          {step === 7 && (
            <div className="space-y-6">
              <p className="text-provecho-muted">{T('This is exactly what verified receivers will see:')}</p>
              {!photo && (
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-2xl bg-provecho-tint px-4 py-3 text-sm">
                  <Camera className="w-4 h-4 text-provecho-primary" aria-hidden="true" />
                  {T('Listings with a photo are easier for receivers to trust.')}
                  <button type="button" onClick={() => goTo(PHOTO_STEP)} className="font-semibold text-provecho-primary underline underline-offset-2">
                    {T('Add a photo')}
                  </button>
                </p>
              )}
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
                  <strong>{T('I confirm this food is safe to eat.')}</strong>{' '}
                  {T('It was prepared, stored and handled hygienically, it has not been served on plates or partly eaten, it is within its safe-to-eat time, and the details above (including allergens) are correct to the best of my knowledge.')}
                </span>
              </label>
              <p className="text-sm text-provecho-muted leading-relaxed">
                {T('By publishing, you agree to the')}{' '}
                <Link href="/terms#donors" className="font-semibold text-provecho-primary underline underline-offset-2">
                  {T('Terms of Use for donors')}
                </Link>
                {T('. Everything above becomes public except your exact address and pickup instructions, which only the receiver you approve (and their volunteer) will see. See the')}{' '}
                <Link href="/privacy#sharing" className="font-semibold text-provecho-primary underline underline-offset-2">
                  {T('Privacy Policy')}
                </Link>
                .
              </p>
              {submitError && (
                <p role="alert" className="rounded-2xl bg-red-50 border border-red-200 text-red-800 px-4 py-3 text-sm">
                  {T(submitError)}
                </p>
              )}
              <button type="button" className="btn-primary w-full text-lg !min-h-[3.5rem]" onClick={publish} disabled={submitting}>
                {submitting ? <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" /> : <CheckCircle2 className="w-5 h-5" aria-hidden="true" />}
                {submitting ? T('Publishing…') : T('Publish Food Donation')}
              </button>
            </div>
          )}

          {stepError && (
            <p role="alert" className="rounded-2xl bg-red-50 border border-red-200 text-red-800 px-4 py-3 text-sm font-medium">
              {T(stepError)}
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
              {T('Back')}
            </button>
            {step < TOTAL_STEPS && (
              <button type="button" onClick={() => goTo(step + 1)} className="btn-primary">
                {step === PHOTO_STEP && !photo ? T('Skip for now') : T('Continue')}
                <ChevronRight className="w-5 h-5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </main>
      <ConfirmDialog
        open={confirmRemovePhoto}
        tone="danger"
        title={T('Remove this photo?')}
        body={T('Receivers will see a plain placeholder instead. You can add a new photo before publishing.')}
        confirmLabel={T('Remove photo')}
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
