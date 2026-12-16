'use client';

import { DIET_TYPES } from '@/lib/donors';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { BadgeCheck, Clock, Loader2, Lock, Search, ShieldAlert } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { FormAlert } from '@/components/FormAlert';
import { VerificationDocuments } from '@/components/VerificationDocuments';
import { apiRequest } from '@/services/api';
import { BENGALURU_CENTRE } from '@/lib/listings';
import { RECEIVER_TYPES } from '@/lib/receivers';
import { RoleGate } from '@/components/RoleGate';

const LocationPicker = dynamic(() => import('@/components/LocationPicker').then((m) => m.LocationPicker), {
  ssr: false,
  loading: () => <div className="h-72 rounded-[20px] bg-provecho-light animate-pulse" />,
});


interface Form {
  name: string;
  type: string;
  registrationNumber: string;
  approximateArea: string;
  city: string;
  exactAddress: string;
  lat: number;
  lng: number;
  capacity: number;
  transport: boolean;
  radius: number;
  acceptedCategories: string[];
  excludedDiets: string[];
}

const EMPTY: Form = {
  name: '',
  type: 'ngo',
  registrationNumber: '',
  approximateArea: '',
  city: 'Bengaluru',
  exactAddress: '',
  lat: BENGALURU_CENTRE.lat,
  lng: BENGALURU_CENTRE.lng,
  capacity: 50,
  transport: false,
  radius: 15,
  acceptedCategories: [],
  excludedDiets: [],
};

const RECEIVER_FOOD_CATEGORIES = [
  { value: 'cooked-meals', label: 'Meals' },
  { value: 'rice-dishes', label: 'Rice dishes' },
  { value: 'vegetables', label: 'Vegetables' },
  { value: 'fruits', label: 'Fruits' },
  { value: 'bakery-bread', label: 'Bakery' },
  { value: 'snacks', label: 'Snacks' },
  { value: 'dairy-beverages', label: 'Dairy' },
  { value: 'packaged-grains', label: 'Packaged food' },
  { value: 'other-food', label: 'Other' },
];

function toggleValue(list: string[], v: string) {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}

export default function ReceiverOrganisationPage() {
  return (
    <RoleGate roles={['receiver', 'admin']}>
      <ReceiverOrganisationPageInner />
    </RoleGate>
  );
}

function ReceiverOrganisationPageInner() {
  const [form, setForm] = useState<Form>(EMPTY);
  const [org, setOrg] = useState<any>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'signed-out'>('loading');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));

  useEffect(() => {
    apiRequest<any>('/organizations/mine')
      .then((o) => {
        setOrg(o);
        if (o) {
          setForm({
            name: o.name,
            type: o.type,
            registrationNumber: o.registration_number ?? '',
            approximateArea: o.approximate_area,
            city: o.city,
            exactAddress: o.exact_address,
            // No saved point yet (or a bad value): start the map at the city centre instead of breaking it.
            lat: Number.isFinite(Number(o.latitude)) && o.latitude != null ? Number(o.latitude) : BENGALURU_CENTRE.lat,
            lng: Number.isFinite(Number(o.longitude)) && o.longitude != null ? Number(o.longitude) : BENGALURU_CENTRE.lng,
            capacity: o.daily_capacity_portions ?? 50,
            transport: Boolean(o.has_own_transport),
            radius: Number(o.max_pickup_radius_km ?? 15),
            acceptedCategories: o.accepted_categories ?? [],
            excludedDiets: o.excluded_diet_types ?? [],
          });
        }
        setState('ready');
      })
      .catch(() => setState('signed-out'));
  }, []);

  const searchAddress = async () => {
    const q = query.trim();
    if (!q) return;
    setSearching(true);
    setResults([]);
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=5&countrycodes=in&q=${encodeURIComponent(`${q}, ${form.city}`)}`;
      const rows = await (await fetch(url, { headers: { Accept: 'application/json' } })).json();
      setResults(rows);
      setError(rows.length === 0 ? 'No places found. Try a landmark or street name, or drag the pin on the map.' : null);
    } catch {
      setError('Address search is not available right now. You can drag the pin on the map instead.');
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
      approximateArea: f.approximateArea || a.suburb || a.neighbourhood || a.city_district || '',
      city: a.city || a.town || f.city,
    }));
    setResults([]);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(false);
    if (form.name.trim().length < 2) return setError('Please add your organisation’s name.');
    if (form.approximateArea.trim().length < 2) return setError('Please add your area, for example Shivajinagar.');
    if (form.exactAddress.trim().length < 5) return setError('Please add your full address.');
    if (!(form.capacity >= 1)) return setError('Please add how many meals you can take in a day.');
    setError(null);
    setSaving(true);
    try {
      const body = JSON.stringify({
        name: form.name.trim(),
        type: form.type,
        registrationNumber: form.registrationNumber.trim() || undefined,
        city: form.city.trim(),
        approximateArea: form.approximateArea.trim(),
        exactAddress: form.exactAddress.trim(),
        latitude: form.lat,
        longitude: form.lng,
        dailyCapacityPortions: Math.round(form.capacity),
        hasOwnTransport: form.transport,
        maxPickupRadiusKm: form.radius,
        acceptedCategories: form.acceptedCategories,
        excludedDietTypes: form.excludedDiets,
      });
      const next = await apiRequest<any>(org ? '/organizations/mine' : '/organizations', { method: org ? 'PUT' : 'POST', body });
      setOrg(next);
      setSaved(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: any) {
      setError(err.message || 'Could not save. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const locked = org?.verification_status === 'suspended';

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 w-full max-w-3xl mx-auto px-[4%] py-10 space-y-6">
        <div>
          <Link href="/dashboard/receiver" className="text-sm font-semibold text-provecho-primary hover:underline inline-flex items-center min-h-[44px]">
            ← My food requests
          </Link>
          <h1 className="mt-2 text-[clamp(2rem,4vw,2.8rem)] text-provecho-text">Your organisation</h1>
          <p className="text-provecho-muted mt-1">
            Provecho gives food to organisations that serve people in need. Tell us about yours. The Provecho team checks
            every organisation before it can request food.
          </p>
        </div>

        {state === 'loading' && <div className="h-40 rounded-3xl bg-provecho-light animate-pulse" aria-label="Loading" />}
        {state === 'signed-out' && (
          <FormAlert tone="info" title="Sign in as a food receiver">
            <Link href="/login" className="font-semibold underline">Sign in</Link> with a receiver account to register your organisation.
          </FormAlert>
        )}

        {state === 'ready' && (
          <>
            {org && <StatusCard org={org} />}
            {saved && (
              <FormAlert tone="success" title="Saved">
                {org?.verification_status === 'verified'
                  ? 'Your details are updated. You can keep requesting food.'
                  : 'We will check your details and let you know. You can browse food meanwhile.'}{' '}
                <Link href="/find-food" className="font-semibold underline">Find food</Link>
              </FormAlert>
            )}

            <form onSubmit={save} className="card p-6 sm:p-8 space-y-6" noValidate>
              <fieldset disabled={locked} className="space-y-6">
                <div>
                  <label htmlFor="org-name" className="block font-semibold mb-2">Organisation name</label>
                  <input id="org-name" className="field" value={form.name} onChange={(e) => set('name', e.target.value)} maxLength={160} placeholder="e.g. Hope Shelter Trust" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="org-type" className="block font-semibold mb-2">Type</label>
                    <select id="org-type" className="field" value={form.type} onChange={(e) => set('type', e.target.value)}>
                      {RECEIVER_TYPES.map((t) => (
                        <option key={t.value} value={t.value}>{t.label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="org-reg" className="block font-semibold mb-2">
                      Registration number <span className="font-normal text-provecho-muted">(recommended)</span>
                    </label>
                    <input id="org-reg" className="field" value={form.registrationNumber} onChange={(e) => set('registrationNumber', e.target.value)} maxLength={80} placeholder="Trust, society, 12A or Darpan ID" />
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-2xl bg-provecho-light text-provecho-primaryDark px-4 py-3 text-sm">
                  <Lock className="w-5 h-5 mt-0.5 shrink-0" aria-hidden="true" />
                  <p>
                    Donors and the public only see your organisation name and area. Your full address is used to work out
                    distances and is shared only with the Provecho team and, for a delivery, the volunteer bringing the food.
                  </p>
                </div>

                <div>
                  <label htmlFor="addrSearch" className="block font-semibold mb-2">Find your place on the map</label>
                  <div className="flex gap-2">
                    <input
                      id="addrSearch"
                      className="field"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          searchAddress();
                        }
                      }}
                      placeholder="Organisation name, landmark or street"
                      aria-describedby="addrSearch-note"
                    />
                    <button type="button" className="btn-primary !px-5 shrink-0" onClick={searchAddress} disabled={searching}>
                      {searching ? <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" /> : <Search className="w-5 h-5" aria-hidden="true" />}
                      <span className="sr-only">Search</span>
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
                {state === 'ready' && (
                  <LocationPicker key={org?.id ?? 'new'} lat={form.lat} lng={form.lng} onChange={({ lat, lng }) => setForm((f) => ({ ...f, lat, lng }))} />
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="org-area" className="block font-semibold mb-2">
                      Area <span className="font-normal text-provecho-muted">(shown to donors)</span>
                    </label>
                    <input id="org-area" className="field" value={form.approximateArea} onChange={(e) => set('approximateArea', e.target.value)} maxLength={120} placeholder="e.g. Shivajinagar" />
                  </div>
                  <div>
                    <label htmlFor="org-city" className="block font-semibold mb-2">City</label>
                    <input id="org-city" className="field" value={form.city} onChange={(e) => set('city', e.target.value)} maxLength={80} />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="org-addr" className="block font-semibold mb-2">
                      Full address <span className="font-normal text-provecho-muted">(private)</span>
                    </label>
                    <input id="org-addr" className="field" value={form.exactAddress} onChange={(e) => set('exactAddress', e.target.value)} maxLength={500} placeholder="Door no, street, landmark" />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="org-cap" className="block font-semibold mb-2">Meals you can take in a day</label>
                    <input id="org-cap" type="number" min={1} inputMode="numeric" className="field" value={form.capacity} onChange={(e) => set('capacity', Number(e.target.value))} />
                  </div>
                  <div>
                    <label htmlFor="org-radius" className="block font-semibold mb-2">How far can you collect from? (km)</label>
                    <input id="org-radius" type="number" min={1} max={100} inputMode="numeric" className="field" value={form.radius} onChange={(e) => set('radius', Math.min(100, Math.max(1, Number(e.target.value) || 1)))} />
                  </div>
                </div>
                <label className="flex items-start gap-3 cursor-pointer">
                  <input type="checkbox" className="mt-1 w-5 h-5 accent-provecho-primary" checked={form.transport} onChange={(e) => set('transport', e.target.checked)} />
                  <span>
                    <span className="font-semibold">We can collect food ourselves</span>
                    <span className="block text-sm text-provecho-muted">Leave unticked if you need a volunteer to bring it.</span>
                  </span>
                </label>
              </fieldset>

              <fieldset className="card p-6 space-y-4">
                <legend className="sr-only">Food preferences</legend>
                <div>
                  <h2 className="text-xl font-bold">Food preferences</h2>
                  <p className="text-sm text-provecho-muted">
                    Used to suggest food on Find Food. You can still see and request everything else.
                  </p>
                </div>
                <div>
                  <p className="font-semibold mb-2">Food you accept <span className="font-normal text-provecho-muted">(none ticked = everything)</span></p>
                  <div className="flex flex-wrap gap-2">
                    {RECEIVER_FOOD_CATEGORIES.map((c) => (
                      <button key={c.value} type="button" className="chip" aria-pressed={form.acceptedCategories.includes(c.value)}
                        onClick={() => set('acceptedCategories', toggleValue(form.acceptedCategories, c.value))}>
                        {c.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="font-semibold mb-2">Food you can&apos;t accept</p>
                  <div className="flex flex-wrap gap-2">
                    {DIET_TYPES.map((d) => (
                      <button key={d.value} type="button" className="chip" aria-pressed={form.excludedDiets.includes(d.value)}
                        onClick={() => set('excludedDiets', toggleValue(form.excludedDiets, d.value))}>
                        {d.label}
                      </button>
                    ))}
                  </div>
                </div>
              </fieldset>

              {error && <FormAlert tone="error">{error}</FormAlert>}
              {org && org.verification_status === 'verified' && (
                <p className="text-sm text-provecho-muted">
                  Changing the name, type or registration number sends your organisation back for checking.
                </p>
              )}
              <button type="submit" className="btn-primary" disabled={saving || locked}>
                {saving && <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />}
                {!org ? 'Send for verification' : org.verification_status === 'rejected' ? 'Send for checking again' : 'Save changes'}
              </button>
            </form>
            {org && <VerificationDocuments disabled={locked} />}
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}

function StatusCard({ org }: { org: any }) {
  const s = org.verification_status as 'pending' | 'verified' | 'rejected' | 'suspended';
  const text = {
    verified: { title: 'Verified', body: 'You can request food from donors.', Icon: BadgeCheck, cls: 'bg-provecho-light text-provecho-primaryDark' },
    pending: { title: 'Waiting for verification', body: 'The Provecho team is checking your details. You can browse food, and request it once you are verified.', Icon: Clock, cls: 'bg-provecho-accentTint text-provecho-accentText' },
    rejected: {
      title: 'Not verified',
      body: `We couldn't verify your organisation${org.rejection_reason ? `: ${org.rejection_reason.replace(/\.?$/, '.')}` : '.'} Update your details below and send them again.`,
      Icon: ShieldAlert,
      cls: 'bg-red-50 text-red-800',
    },
    suspended: { title: 'Suspended', body: 'Your organisation is suspended. Please contact Provecho.', Icon: ShieldAlert, cls: 'bg-red-50 text-red-800' },
  }[s];
  if (!text) return null;
  const { Icon } = text;
  return (
    <div className={`rounded-3xl px-5 py-4 flex items-start gap-3 ${text.cls}`} role="status">
      <Icon className="w-6 h-6 shrink-0" aria-hidden="true" />
      <div>
        <p className="font-bold">{text.title}</p>
        <p className="text-sm">{text.body}</p>
      </div>
    </div>
  );
}
