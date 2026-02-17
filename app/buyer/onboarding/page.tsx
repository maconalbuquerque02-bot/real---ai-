'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api';

const amenities = ['Parking', 'Gym', 'Pool', 'Balcony', 'Garden', 'Pet Friendly'];

export default function BuyerOnboardingPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    budgetMin: 200000,
    budgetMax: 600000,
    financingType: 'mortgage',
    intent: 'living',
    timeline: '0-3 months',
    requiredAmenities: [] as string[],
    incomeRange: '80k-150k'
  });

  const toggleAmenity = (amenity: string) => {
    setForm((prev) => ({
      ...prev,
      requiredAmenities: prev.requiredAmenities.includes(amenity)
        ? prev.requiredAmenities.filter((a) => a !== amenity)
        : [...prev.requiredAmenities, amenity]
    }));
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await apiFetch('/buyer/profile', { method: 'POST', body: JSON.stringify(form) });
    router.push('/buyer/swipe');
  };

  return (
    <form onSubmit={onSubmit} className="mx-auto max-w-2xl space-y-4 rounded-2xl bg-white p-6 shadow-sm">
      <h1 className="text-2xl font-semibold">Buyer onboarding</h1>
      <div className="grid gap-4 sm:grid-cols-2">
        <input className="rounded-xl border px-3 py-2" type="number" value={form.budgetMin} onChange={(e) => setForm({ ...form, budgetMin: Number(e.target.value) })} placeholder="Budget min" />
        <input className="rounded-xl border px-3 py-2" type="number" value={form.budgetMax} onChange={(e) => setForm({ ...form, budgetMax: Number(e.target.value) })} placeholder="Budget max" />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <select className="rounded-xl border px-3 py-2" value={form.financingType} onChange={(e) => setForm({ ...form, financingType: e.target.value })}>
          <option value="cash">Cash</option><option value="mortgage">Mortgage</option><option value="preApproved">Pre-Approved</option>
        </select>
        <select className="rounded-xl border px-3 py-2" value={form.intent} onChange={(e) => setForm({ ...form, intent: e.target.value })}>
          <option value="living">Living</option><option value="investment">Investment</option><option value="relocation">Relocation</option>
        </select>
        <select className="rounded-xl border px-3 py-2" value={form.timeline} onChange={(e) => setForm({ ...form, timeline: e.target.value })}>
          <option>0-3 months</option><option>3-6 months</option><option>6-12+ months</option>
        </select>
      </div>
      <select className="w-full rounded-xl border px-3 py-2" value={form.incomeRange} onChange={(e) => setForm({ ...form, incomeRange: e.target.value })}>
        <option value="<50k">&lt;50k</option><option value="50k-80k">50k-80k</option><option value="80k-150k">80k-150k</option><option value=">150k">&gt;150k</option>
      </select>
      <div>
        <p className="mb-2 text-sm font-medium">Required amenities</p>
        <div className="flex flex-wrap gap-2">
          {amenities.map((amenity) => (
            <button
              key={amenity}
              type="button"
              onClick={() => toggleAmenity(amenity)}
              className={`rounded-full px-3 py-1 text-sm ${form.requiredAmenities.includes(amenity) ? 'bg-fuchsia-500 text-white' : 'bg-slate-100'}`}
            >
              {amenity}
            </button>
          ))}
        </div>
      </div>
      <button className="rounded-xl bg-cyan-500 px-4 py-2 font-semibold text-white">Save & Start Swiping</button>
    </form>
  );
}
