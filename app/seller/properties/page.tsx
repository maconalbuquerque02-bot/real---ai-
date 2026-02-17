'use client';

import { FormEvent, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';

type SellerProperty = {
  _id: string;
  title: string;
  location: string;
  price: number;
  amenities: string[];
};

const defaultProperty = {
  title: '',
  description: '',
  price: 350000,
  financingAccepted: ['cash', 'mortgage'],
  intentSupported: ['living'],
  amenities: ['Parking'],
  location: '',
  images: ['https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1200']
};

export default function SellerPropertiesPage() {
  const [properties, setProperties] = useState<SellerProperty[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(defaultProperty);

  const load = async () => {
    const data = await apiFetch<{ properties: SellerProperty[] }>('/properties/mine');
    setProperties(data.properties);
  };

  useEffect(() => {
    load();
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    await apiFetch('/properties', { method: 'POST', body: JSON.stringify(form) });
    setShowForm(false);
    setForm(defaultProperty);
    await load();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">My properties</h1>
        <button onClick={() => setShowForm((v) => !v)} className="rounded-xl bg-amber-400 px-4 py-2 font-semibold">
          Add Property
        </button>
      </div>
      {showForm && (
        <form onSubmit={submit} className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
          <input className="w-full rounded-xl border px-3 py-2" placeholder="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          <textarea className="w-full rounded-xl border px-3 py-2" placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required />
          <div className="grid gap-3 sm:grid-cols-2">
            <input className="rounded-xl border px-3 py-2" type="number" value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} required />
            <input className="rounded-xl border px-3 py-2" placeholder="Location" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} required />
          </div>
          <button className="rounded-xl bg-cyan-500 px-4 py-2 font-semibold text-white">Save listing</button>
        </form>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {properties.map((property) => (
          <div key={property._id} className="rounded-xl bg-white p-4 shadow-sm">
            <h3 className="font-semibold">{property.title}</h3>
            <p className="text-sm text-slate-500">{property.location}</p>
            <p className="font-semibold text-fuchsia-600">${property.price.toLocaleString()}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
