'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Save,
  ShieldAlert,
  Camera,
  MapPin,
} from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { apiRequest } from '@/services/api';

const TOTAL_STEPS = 7;

export default function DonateFoodPage() {
  const [step, setStep] = useState(1);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    title: '',
    description: '',
    totalQuantity: 20,
    quantityUnit: 'portions',
    categoryId: '',
    categoryLabel: 'Cooked Meals',
    preparedAt: '',
    safeUntil: '',
    storageMethod: 'hot_held',
    allergens: [] as string[],
    packagingCondition: 'sealed_food_grade',
    donorSafetyConfirmed: false,
    city: 'Bengaluru',
    approximateArea: '',
    exactPickupAddress: '',
    pickupInstructions: '',
    latitude: 12.9716,
    longitude: 77.5946,
    imageUrl: '',
  });

  const toggleAllergen = (item: string) => {
    setForm((prev) => ({
      ...prev,
      allergens: prev.allergens.includes(item)
        ? prev.allergens.filter((a) => a !== item)
        : [...prev.allergens, item],
    }));
  };

  const handlePublish = async (isDraft = false) => {
    setError(null);
    if (!isDraft && !form.donorSafetyConfirmed) {
      setError('Please confirm the food safety checklist before publishing.');
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest('/listings', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          categoryId: form.categoryId || '00000000-0000-0000-0000-000000000001',
          imageUrls: form.imageUrl ? [form.imageUrl] : [],
          isDraft,
        }),
      });
      setSubmitted(true);
    } catch (err: any) {
      setError(err.message || 'Sign in as a Donor to publish live listings, or check your form fields.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <main id="main-content" className="flex-1 flex items-center justify-center px-4 py-16">
          <div className="max-w-md w-full bg-white rounded-3xl border border-emerald-100 p-8 text-center space-y-5 shadow-sm">
            <div className="w-16 h-16 rounded-full bg-provecho-light text-provecho-primary mx-auto flex items-center justify-center">
              <CheckCircle2 className="w-10 h-10" aria-hidden="true" />
            </div>
            <h1 className="text-2xl font-extrabold text-provecho-text">Thank You for Your Donation!</h1>
            <p className="text-sm text-provecho-muted">
              Your food listing is now saved. Nearby verified Food Receivers will be notified and can request portions right away.
            </p>
            <div className="flex flex-col gap-3 pt-2">
              <Link
                href="/dashboard/donor"
                className="touch-target w-full py-3 rounded-xl bg-provecho-primary text-white font-bold"
              >
                Go to Donor Dashboard
              </Link>
              <button
                type="button"
                onClick={() => {
                  setSubmitted(false);
                  setStep(1);
                }}
                className="touch-target w-full py-3 rounded-xl border border-emerald-200 font-semibold"
              >
                Donate Another Item
              </button>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 max-w-2xl w-full mx-auto px-4 py-10">
        <div className="mb-6">
          <div className="flex items-center justify-between text-sm font-semibold text-provecho-muted mb-2">
            <span>Donate Food — Step {step} of {TOTAL_STEPS}</span>
            <span>{Math.round((step / TOTAL_STEPS) * 100)}%</span>
          </div>
          <div
            className="w-full h-3 bg-emerald-100 rounded-full overflow-hidden"
            role="progressbar"
            aria-valuenow={step}
            aria-valuemin={1}
            aria-valuemax={TOTAL_STEPS}
          >
            <div
              className="h-full bg-provecho-primary transition-all"
              style={{ width: `${(step / TOTAL_STEPS) * 100}%` }}
            />
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-emerald-100 shadow-sm p-6 sm:p-8 space-y-6">
          {error && (
            <div role="alert" className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm">
              {error}
            </div>
          )}

          {/* STEP 1: Food Details */}
          {step === 1 && (
            <div className="space-y-4">
              <h1 className="text-2xl font-bold">1. What food are you donating?</h1>
              <p className="text-sm text-provecho-muted">Use a simple, clear name so shelters know what is available.</p>
              <div>
                <label htmlFor="title" className="block text-sm font-semibold mb-1.5">Food Name *</label>
                <input
                  id="title"
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Vegetable Pulao & Dal"
                  className="touch-target w-full px-4 py-3 rounded-xl border border-emerald-200"
                />
              </div>
              <div>
                <label htmlFor="desc" className="block text-sm font-semibold mb-1.5">Short Description</label>
                <textarea
                  id="desc"
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Mention whether it is vegetarian, freshly cooked, or packed in containers."
                  className="w-full px-4 py-3 rounded-xl border border-emerald-200"
                />
              </div>
            </div>
          )}

          {/* STEP 2: Quantity & Category */}
          {step === 2 && (
            <div className="space-y-4">
              <h1 className="text-2xl font-bold">2. Quantity & Food Category</h1>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="qty" className="block text-sm font-semibold mb-1.5">Quantity *</label>
                  <input
                    id="qty"
                    type="number"
                    min={1}
                    value={form.totalQuantity}
                    onChange={(e) => setForm({ ...form, totalQuantity: Number(e.target.value) })}
                    className="touch-target w-full px-4 py-3 rounded-xl border border-emerald-200"
                  />
                </div>
                <div>
                  <label htmlFor="unit" className="block text-sm font-semibold mb-1.5">Unit *</label>
                  <select
                    id="unit"
                    value={form.quantityUnit}
                    onChange={(e) => setForm({ ...form, quantityUnit: e.target.value })}
                    className="touch-target w-full px-4 py-3 rounded-xl border border-emerald-200 bg-white"
                  >
                    <option value="portions">Portions / Meals</option>
                    <option value="kg">Kilograms (kg)</option>
                    <option value="packets">Packets</option>
                    <option value="boxes">Boxes</option>
                    <option value="liters">Liters</option>
                  </select>
                </div>
              </div>
              <fieldset className="space-y-2">
                <legend className="text-sm font-semibold mb-1">Food Category</legend>
                {['Cooked Meals', 'Fresh Fruits & Vegetables', 'Bakery & Bread', 'Dairy & Beverages', 'Packaged & Dry Grains'].map(
                  (cat) => (
                    <label
                      key={cat}
                      className={`flex items-center gap-3 p-3.5 rounded-xl border cursor-pointer touch-target ${
                        form.categoryLabel === cat ? 'border-provecho-primary bg-provecho-light/60' : 'border-emerald-100'
                      }`}
                    >
                      <input
                        type="radio"
                        name="category"
                        checked={form.categoryLabel === cat}
                        onChange={() => setForm({ ...form, categoryLabel: cat })}
                      />
                      <span className="font-medium text-sm">{cat}</span>
                    </label>
                  ),
                )}
              </fieldset>
            </div>
          )}

          {/* STEP 3: Preparation & Safe-to-Eat Deadline */}
          {step === 3 && (
            <div className="space-y-4">
              <h1 className="text-2xl font-bold">3. Preparation & Safe-to-Eat Time</h1>
              <p className="text-sm text-provecho-muted">
                Accurate times help receivers collect food while it is fresh and safe.
              </p>
              <div>
                <label htmlFor="preparedAt" className="block text-sm font-semibold mb-1.5">When was it prepared? *</label>
                <input
                  id="preparedAt"
                  type="datetime-local"
                  value={form.preparedAt}
                  onChange={(e) => setForm({ ...form, preparedAt: e.target.value })}
                  className="touch-target w-full px-4 py-3 rounded-xl border border-emerald-200"
                />
              </div>
              <div>
                <label htmlFor="safeUntil" className="block text-sm font-semibold mb-1.5">Safe to eat until *</label>
                <input
                  id="safeUntil"
                  type="datetime-local"
                  value={form.safeUntil}
                  onChange={(e) => setForm({ ...form, safeUntil: e.target.value })}
                  className="touch-target w-full px-4 py-3 rounded-xl border border-emerald-200"
                />
              </div>
            </div>
          )}

          {/* STEP 4: Storage & Allergens */}
          {step === 4 && (
            <div className="space-y-5">
              <h1 className="text-2xl font-bold">4. Storage & Allergen Information</h1>
              <div>
                <label htmlFor="storage" className="block text-sm font-semibold mb-1.5">How is the food stored?</label>
                <select
                  id="storage"
                  value={form.storageMethod}
                  onChange={(e) => setForm({ ...form, storageMethod: e.target.value })}
                  className="touch-target w-full px-4 py-3 rounded-xl border border-emerald-200 bg-white"
                >
                  <option value="hot_held">Kept Hot (above 60°C)</option>
                  <option value="refrigerated">Refrigerated (below 5°C)</option>
                  <option value="frozen">Frozen</option>
                  <option value="room_temperature">Room Temperature (Dry / Baked)</option>
                </select>
              </div>
              <fieldset>
                <legend className="text-sm font-semibold mb-2">Common Allergens (Select any that apply)</legend>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {['nuts', 'dairy', 'gluten', 'soy', 'eggs', 'shellfish'].map((allergen) => (
                    <label
                      key={allergen}
                      className={`flex items-center gap-2 p-3 rounded-xl border cursor-pointer touch-target capitalize text-sm ${
                        form.allergens.includes(allergen)
                          ? 'border-provecho-primary bg-provecho-light/60 font-semibold'
                          : 'border-emerald-100'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={form.allergens.includes(allergen)}
                        onChange={() => toggleAllergen(allergen)}
                      />
                      <span>{allergen}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>
          )}

          {/* STEP 5: Pickup Location */}
          {step === 5 && (
            <div className="space-y-4">
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <MapPin className="w-6 h-6 text-provecho-primary" aria-hidden="true" />
                <span>5. Pickup Location</span>
              </h1>
              <p className="text-sm text-provecho-muted">
                Only your approximate neighborhood is shown publicly. Your exact address is shared only after you approve a receiver.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="city" className="block text-sm font-semibold mb-1.5">City *</label>
                  <input
                    id="city"
                    type="text"
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    className="touch-target w-full px-4 py-3 rounded-xl border border-emerald-200"
                  />
                </div>
                <div>
                  <label htmlFor="area" className="block text-sm font-semibold mb-1.5">Approximate Area / Landmark *</label>
                  <input
                    id="area"
                    type="text"
                    value={form.approximateArea}
                    onChange={(e) => setForm({ ...form, approximateArea: e.target.value })}
                    placeholder="e.g. Indiranagar 100ft Road"
                    className="touch-target w-full px-4 py-3 rounded-xl border border-emerald-200"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="exactAddr" className="block text-sm font-semibold mb-1.5">Exact Pickup Address (Private) *</label>
                <input
                  id="exactAddr"
                  type="text"
                  value={form.exactPickupAddress}
                  onChange={(e) => setForm({ ...form, exactPickupAddress: e.target.value })}
                  placeholder="Building number, street, gate instructions"
                  className="touch-target w-full px-4 py-3 rounded-xl border border-emerald-200"
                />
              </div>
            </div>
          )}

          {/* STEP 6: Photographs */}
          {step === 6 && (
            <div className="space-y-4">
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <Camera className="w-6 h-6 text-provecho-primary" aria-hidden="true" />
                <span>6. Add a Food Photograph</span>
              </h1>
              <p className="text-sm text-provecho-muted">
                Clear photos help shelters see packaging and portions. You can upload to Supabase Storage or paste an image URL.
              </p>
              <div>
                <label htmlFor="imgUrl" className="block text-sm font-semibold mb-1.5">Image URL (Optional)</label>
                <input
                  id="imgUrl"
                  type="url"
                  value={form.imageUrl}
                  onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                  placeholder="https://..."
                  className="touch-target w-full px-4 py-3 rounded-xl border border-emerald-200"
                />
              </div>
            </div>
          )}

          {/* STEP 7: Review & Safety Confirmation */}
          {step === 7 && (
            <div className="space-y-5">
              <h1 className="text-2xl font-bold">7. Review & Publish</h1>
              <div className="bg-provecho-bg rounded-2xl p-4 border border-emerald-100 space-y-2 text-sm">
                <p><strong>Food:</strong> {form.title || 'Not specified'}</p>
                <p><strong>Quantity:</strong> {form.totalQuantity} {form.quantityUnit} ({form.categoryLabel})</p>
                <p><strong>Area:</strong> {form.approximateArea || 'Not specified'}, {form.city}</p>
                <p><strong>Storage:</strong> {form.storageMethod.replace('_', ' ')}</p>
              </div>

              <label className="flex items-start gap-3 p-4 rounded-2xl bg-amber-50 border border-amber-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.donorSafetyConfirmed}
                  onChange={(e) => setForm({ ...form, donorSafetyConfirmed: e.target.checked })}
                  className="mt-1"
                />
                <span className="text-sm text-amber-950">
                  <ShieldAlert className="w-4 h-4 inline mr-1.5 text-amber-700" aria-hidden="true" />
                  I confirm this food was prepared hygienically, stored safely, and is fit for human consumption.
                </span>
              </label>
            </div>
          )}

          {/* Navigation Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-emerald-100">
            <div className="flex items-center gap-2">
              {step > 1 && (
                <button
                  type="button"
                  onClick={() => setStep(step - 1)}
                  className="touch-target px-4 py-2.5 rounded-xl border border-emerald-200 font-semibold text-sm flex items-center gap-1"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                  <span>Back</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => handlePublish(true)}
                className="touch-target px-4 py-2.5 rounded-xl border border-emerald-200 text-provecho-muted font-semibold text-sm flex items-center gap-1.5 hover:bg-provecho-bg"
              >
                <Save className="w-4 h-4" aria-hidden="true" />
                <span>Save Draft</span>
              </button>
            </div>

            {step < TOTAL_STEPS ? (
              <button
                type="button"
                onClick={() => setStep(step + 1)}
                className="touch-target px-6 py-3 rounded-xl bg-provecho-primary text-white font-bold text-sm flex items-center gap-1.5 hover:bg-provecho-primaryDark"
              >
                <span>Next Step</span>
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={() => handlePublish(false)}
                className="touch-target px-6 py-3 rounded-xl bg-provecho-primary text-white font-bold text-sm hover:bg-provecho-primaryDark disabled:opacity-60"
              >
                {submitting ? 'Publishing...' : 'Publish Food Donation'}
              </button>
            )}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
