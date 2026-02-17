'use client';

import { FormEvent, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';

export default function SellerSettingsPage() {
  const [form, setForm] = useState({ minStrengthLabel: 'good', autoAcceptStrong: true, autoRejectWeak: false });

  useEffect(() => {
    apiFetch<{ settings: typeof form }>('/seller/settings').then((data) => setForm(data.settings)).catch(() => {});
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    await apiFetch('/seller/settings', { method: 'POST', body: JSON.stringify(form) });
    alert('Settings updated');
  };

  return (
    <form onSubmit={submit} className="mx-auto max-w-xl space-y-4 rounded-2xl bg-white p-6 shadow-sm">
      <h1 className="text-2xl font-semibold">Seller settings</h1>
      <select className="w-full rounded-xl border px-3 py-2" value={form.minStrengthLabel} onChange={(e) => setForm({ ...form, minStrengthLabel: e.target.value })}>
        <option value="weak">Weak and above</option>
        <option value="good">Good and above</option>
        <option value="strong">Strong only</option>
      </select>
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={form.autoAcceptStrong} onChange={(e) => setForm({ ...form, autoAcceptStrong: e.target.checked })} />
        Auto accept strong buyers
      </label>
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={form.autoRejectWeak} onChange={(e) => setForm({ ...form, autoRejectWeak: e.target.checked })} />
        Auto reject weak buyers
      </label>
      <button className="rounded-xl bg-fuchsia-500 px-4 py-2 font-semibold text-white">Save settings</button>
    </form>
  );
}
