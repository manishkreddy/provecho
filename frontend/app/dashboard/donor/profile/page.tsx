'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { BadgeCheck, Clock, Loader2, Lock, Search, ShieldAlert, User } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { FormAlert } from '@/components/FormAlert';
import { apiRequest } from '@/services/api';
import { VerificationDocuments } from '@/components/VerificationDocuments';
import { BENGALURU_CENTRE } from '@/lib/listings';
import { DONOR_CATEGORIES, DonorCategory, DonorTrust, TRUST_TEXT } from '@/lib/donors';
import { RoleGate } from '@/components/RoleGate';

const LocationPicker = dynamic(() => import('@/components/LocationPicker').then((m) => m.LocationPicker), {
  ssr: false,
  loading: () => <div className="h-72 rounded-[20px] bg-provecho-light animate-pulse" />,
});

interface Form {
  category: DonorCategory;
  subtype: string;
  displayName: string;
  publicArea: string;
  city: string;
  about: string;
  isPublic: boolean;
  orgName: string;
  fssaiNumber: string;
  registrationNumber: string;
  exactAddress: string;
  lat: number;
  lng: number;
}

const EMPTY: Form = {
  category: 'household',
  subtype: '',
  displayName: '',
  publicArea: '',
  city: 'Bengaluru',
  about: '',
  isPublic: false,
  orgName: '',
  fssaiNumber: '',
  registrationNumber: '',
  exactAddress: '',
  lat: BENGALURU_CENTRE.lat,
  lng: BENGALURU_CENTRE.lng,
};

export default function DonorProfilePage() {
  return (
    <RoleGate roles={['donor']}>
      <DonorProfilePageInner />
    </RoleGate>
  );
}

function DonorProfilePageInner() {
  const [form, setForm] = useState<Form>(EMPTY);
  const [me, setMe] = useState<any>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'signed-out'>('loading');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const [publicTouched, setPublicTouched] = useState(false);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));
  const isHousehold = form.category === 'household';
  const category = DONOR_CATEGORIES.find((c) => c.value === form.category)!;
  const orgLocked = me?.organization?.verification_status === 'suspended';

  useEffect(() => {
    apiRequest<any>('/donors/me')
      .then((p) => {
        setMe(p);
        const o = p.organization;
        setForm({
          category: p.donor_category,
          subtype: p.donor_subtype ?? '',
          displayName: p.display_name ?? o?.name ?? '',
          publicArea: p.public_area ?? o?.approximate_area ?? '',
          city: p.city ?? o?.city ?? 'Bengaluru',
          about: p.about ?? '',
          isPublic: p.profile_completed_at ? Boolean(p.is_public) : p.donor_category !== 'household',
          orgName: o?.name ?? '',
          fssaiNumber: o?.fssai_number ?? '',
          registrationNumber: o?.registration_number ?? '',
          exactAddress: o?.exact_address ?? '',
          lat: o?.latitude ?? BENGALURU_CENTRE.lat,
          lng: o?.longitude ?? BENGALURU_CENTRE.lng,
        });
        setPublicTouched(Boolean(p.profile_completed_at));
        setState('ready');
      })
      .catch(() => setState('signed-out'));
  }, []);

  const chooseCategory = (c: DonorCategory) =>
    setForm((f) => ({ ...f, category: c, subtype: '', isPublic: publicTouched ? f.isPublic : c !== 'household' }));

  const searchAddress = async () => {
    const q = query.trim();
    if (!q) return;
    setSearching(true);
    setResults([]);
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=5&countrycodes=in&q=${encodeURIComponent(`${q}, ${form.city}`)}`;
      const rows = await (await fetch(url, { headers: { Accept: 'application/json' } })).json();
      setResults(rows);
      if (rows.length === 0) setError('No places found. Try a landmark or street name, or drag the pin on the map.');
      else setError(null);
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
      publicArea: f.publicArea || a.suburb || a.neighbourhood || a.city_district || '',
      city: a.city || a.town || f.city,
    }));
    setResults([]);
  };

  const validate = (): string | null => {
    if (form.displayName.trim().length < 2) return 'Please add the name people will see.';
    if (form.publicArea.trim().length < 2) return 'Please add your area, for example Jayanagar.';
    if (!isHousehold) {
      if (form.orgName.trim().length < 2) return 'Please add the registered business name.';
      if (form.fssaiNumber && !/^\d{14}$/.test(form.fssaiNumber)) return 'The FSSAI number must be 14 digits.';
      if (form.exactAddress.trim().length < 5) return 'Please add the business address.';
    }
    return null;
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(false);
    const err = validate();
    if (err) {
      setError(err);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const p = await apiRequest<any>('/donors/me', {
        method: 'PUT',
        body: JSON.stringify({
          category: form.category,
          subtype: form.subtype || undefined,
          displayName: form.displayName.trim(),
          publicArea: form.publicArea.trim(),
          city: form.city.trim(),
          about: form.about.trim() || undefined,
          isPublic: form.isPublic,
          organization: isHousehold
            ? undefined
            : {
                name: form.orgName.trim(),
                fssaiNumber: form.fssaiNumber.trim() || undefined,
                registrationNumber: form.registrationNumber.trim() || undefined,
                city: form.city.trim(),
                approximateArea: form.publicArea.trim(),
                exactAddress: form.exactAddress.trim(),
                latitude: form.lat,
                longitude: form.lng,
              },
        }),
      });
      setMe(p);
      setSaved(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e: any) {
      setError(e.message || 'Could not save your profile. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const trust: DonorTrust | undefined = me?.trust;

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 w-full max-w-3xl mx-auto px-[4%] py-10 space-y-6">
        <div>
          <Link href="/dashboard/donor" className="text-sm font-semibold text-provecho-primary hover:underline inline-flex items-center min-h-[44px]">
            ← Donor dashboard
          </Link>
          <h1 className="mt-2 text-[clamp(2rem,4vw,2.8rem)] text-provecho-text">Your donor profile</h1>
          <p className="text-provecho-muted mt-1">
            Tell receivers who is sharing the food. Businesses are checked by the Provecho team before they get the
            verified badge. Households don&apos;t need any business papers.
          </p>
        </div>

        {state === 'loading' && <div className="h-40 rounded-3xl bg-provecho-light animate-pulse" aria-label="Loading" />}

        {state === 'signed-out' && (
          <FormAlert tone="info" title="Sign in as a donor">
            <Link href="/login" className="font-semibold underline">Sign in</Link> with a donor account to set up your profile.
          </FormAlert>
        )}

        {state === 'ready' && (
          <>
            {trust && <TrustCard trust={trust} me={me} />}
            {saved && (
              <FormAlert tone="success" title="Profile saved">
                {trust === 'pending_verification'
                  ? 'We will check your business details and let you know. Meanwhile you can publish up to 3 donations at a time.'
                  : 'You can publish donations now.'}{' '}
                <Link href="/donate" className="font-semibold underline">Donate food</Link>
              </FormAlert>
            )}

            <form onSubmit={save} className="card p-6 sm:p-8 space-y-7" noValidate>
              <fieldset>
                <legend className="font-semibold mb-3">What kind of donor are you?</legend>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup">
                  {DONOR_CATEGORIES.map((c) => {
                    const active = form.category === c.value;
                    return (
                      <button
                        key={c.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => chooseCategory(c.value)}
                        className={`rounded-[20px] p-4 text-left border-2 transition-colors ${
                          active ? 'border-provecho-primary bg-provecho-light' : 'border-provecho-border bg-white hover:border-provecho-borderStrong'
                        }`}
                      >
                        <span className="block font-bold">{c.label}</span>
                        <span className="block text-sm text-provecho-muted mt-0.5">{c.hint}</span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <div>
                <label htmlFor="subtype" className="block font-semibold mb-2">
                  Which best describes you? <span className="font-normal text-provecho-muted">(optional)</span>
                </label>
                <select id="subtype" className="field" value={form.subtype} onChange={(e) => set('subtype', e.target.value)}>
                  <option value="">Choose one</option>
                  {category.subtypes.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label htmlFor="displayName" className="block font-semibold mb-2">
                    Name shown to receivers
                  </label>
                  <input
                    id="displayName"
                    className="field"
                    value={form.displayName}
                    onChange={(e) => set('displayName', e.target.value)}
                    placeholder={isHousehold ? 'e.g. The Rao family' : 'e.g. Annapoorna Caterers'}
                    maxLength={120}
                  />
                </div>
                <div>
                  <label htmlFor="publicArea" className="block font-semibold mb-2">
                    Area <span className="font-normal text-provecho-muted">(shown to everyone)</span>
                  </label>
                  <input id="publicArea" className="field" value={form.publicArea} onChange={(e) => set('publicArea', e.target.value)} placeholder="e.g. Jayanagar" maxLength={120} />
                </div>
                <div>
                  <label htmlFor="city" className="block font-semibold mb-2">
                    City
                  </label>
                  <input id="city" className="field" value={form.city} onChange={(e) => set('city', e.target.value)} maxLength={80} />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="about" className="block font-semibold mb-2">
                    About you <span className="font-normal text-provecho-muted">(optional, shown on your public profile)</span>
                  </label>
                  <textarea id="about" className="field min-h-[6rem]" value={form.about} onChange={(e) => set('about', e.target.value)} maxLength={600} />
                </div>
              </div>

              {!isHousehold && (
                <fieldset className="space-y-4 rounded-[20px] border border-provecho-border p-5">
                  <legend className="px-1 font-semibold">Business details for verification</legend>
                  <div className="flex items-start gap-3 rounded-2xl bg-provecho-light text-provecho-primaryDark px-4 py-3 text-sm">
                    <Lock className="w-5 h-5 mt-0.5 shrink-0" aria-hidden="true" />
                    <p>
                      Only the Provecho team sees these. Your full address is shared with a receiver only after you accept their
                      request. Changing the business name or licence numbers sends your profile back for checking.
                    </p>
                  </div>
                  <div>
                    <label htmlFor="orgName" className="block font-semibold mb-2">
                      Registered business name
                    </label>
                    <input id="orgName" className="field" value={form.orgName} onChange={(e) => set('orgName', e.target.value)} maxLength={160} disabled={orgLocked} />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="fssai" className="block font-semibold mb-2">
                        FSSAI licence or registration number
                      </label>
                      <input
                        id="fssai"
                        className="field"
                        inputMode="numeric"
                        value={form.fssaiNumber}
                        onChange={(e) => set('fssaiNumber', e.target.value.replace(/\D/g, '').slice(0, 14))}
                        placeholder="14 digits"
                        aria-describedby="fssai-note"
                        disabled={orgLocked}
                      />
                      <p id="fssai-note" className="mt-1.5 text-xs text-provecho-muted">
                        Food businesses in India need one. It is the fastest way to get verified.
                      </p>
                    </div>
                    <div>
                      <label htmlFor="regNo" className="block font-semibold mb-2">
                        Other registration number <span className="font-normal text-provecho-muted">(optional)</span>
                      </label>
                      <input id="regNo" className="field" value={form.registrationNumber} onChange={(e) => set('registrationNumber', e.target.value)} maxLength={80} placeholder="GST, trade licence…" disabled={orgLocked} />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="addrSearch" className="block font-semibold mb-2">
                      Find your business on the map
                    </label>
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
                        placeholder="Business name, landmark or street"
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
                  <LocationPicker lat={form.lat} lng={form.lng} onChange={({ lat, lng }) => setForm((f) => ({ ...f, lat, lng }))} />
                  <div>
                    <label htmlFor="exact" className="block font-semibold mb-2">
                      Full business address <span className="font-normal text-provecho-muted">(private)</span>
                    </label>
                    <input id="exact" className="field" value={form.exactAddress} onChange={(e) => set('exactAddress', e.target.value)} maxLength={500} placeholder="Door no, street, landmark" />
                  </div>
                </fieldset>
              )}

              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  className="mt-1 w-5 h-5 accent-provecho-primary"
                  checked={form.isPublic}
                  onChange={(e) => {
                    setPublicTouched(true);
                    set('isPublic', e.target.checked);
                  }}
                />
                <span>
                  <span className="font-semibold">Show my profile in the donor directory</span>
                  <span className="block text-sm text-provecho-muted">
                    Shows your name, area, category and donation totals. Never your address, email or phone.
                    {isHousehold ? ' Off by default for households: your listings just say “a household”.' : ''}
                  </span>
                </span>
              </label>

              {error && <FormAlert tone="error">{error}</FormAlert>}

              <div className="flex flex-wrap gap-3">
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving && <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />}
                  {me?.profile_completed_at ? 'Save changes' : 'Save and continue'}
                </button>
                {me?.is_public && me?.profile_completed_at && (
                  <Link href={`/donors/${me.id}`} className="btn-secondary">
                    View public profile
                  </Link>
                )}
              </div>
            </form>
            {me?.organization && !isHousehold && <VerificationDocuments disabled={orgLocked} />}
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}

function TrustCard({ trust, me }: { trust: DonorTrust; me: any }) {
  const t = TRUST_TEXT[trust];
  const Icon = t.tone === 'good' ? BadgeCheck : t.tone === 'bad' ? ShieldAlert : t.tone === 'wait' ? Clock : User;
  const body: Record<DonorTrust, string> = {
    verified: 'Your business was checked by the Provecho team. Receivers see the verified badge on your food.',
    pending_verification: `We are checking your business details. Until then you can have up to ${me.active_listing_limit ?? 3} open donations at a time.`,
    not_verified: me.organization?.rejection_reason
      ? `We could not verify your business: ${me.organization.rejection_reason}. Update your details below to be checked again.`
      : 'We could not verify your business. Update your details below to be checked again.',
    individual: `You're sharing as a household. You can have up to ${me.active_listing_limit ?? 3} open donations at a time.`,
    profile_incomplete: 'Finish this form before you publish food. You can still save drafts.',
  };
  const tone =
    t.tone === 'good'
      ? 'bg-provecho-light text-provecho-primaryDark'
      : t.tone === 'bad'
        ? 'bg-red-50 text-red-800'
        : 'bg-provecho-accentTint text-provecho-accentText';
  return (
    <div className={`rounded-3xl px-5 py-4 flex items-start gap-3 ${tone}`} role="status">
      <Icon className="w-6 h-6 shrink-0" aria-hidden="true" />
      <div>
        <p className="font-bold">{t.label}</p>
        <p className="text-sm">{body[trust]}</p>
      </div>
    </div>
  );
}
