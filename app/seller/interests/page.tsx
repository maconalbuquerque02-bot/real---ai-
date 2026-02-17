'use client';

import { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { StrengthBadge } from '@/components/StrengthBadge';
import { StrengthLabel } from '@/types';

type Interest = {
  interestId: string;
  propertyTitle: string;
  buyerName: string;
  intent: string;
  timeline: string;
  strengthLabel: StrengthLabel;
};

export default function SellerInterestsPage() {
  const [items, setItems] = useState<Interest[]>([]);

  const load = async () => {
    const data = await apiFetch<{ interests: Interest[] }>('/seller/interests');
    setItems(data.interests);
  };

  useEffect(() => {
    load();
  }, []);

  const action = async (interestId: string, type: 'accept' | 'reject') => {
    await apiFetch(`/seller/match/${interestId}/${type}`, { method: 'POST' });
    await load();
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Interested buyers</h1>
      {items.map((item) => (
        <div key={item.interestId} className="space-y-2 rounded-xl bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-semibold">{item.buyerName}</p>
              <p className="text-xs text-slate-500">{item.propertyTitle}</p>
            </div>
            <StrengthBadge value={item.strengthLabel} />
          </div>
          <p className="text-sm text-slate-600">Intent: {item.intent} · Timeline: {item.timeline}</p>
          <div className="flex gap-2">
            <button onClick={() => action(item.interestId, 'accept')} className="rounded-lg bg-cyan-500 px-3 py-1 text-sm font-semibold text-white">Accept</button>
            <button onClick={() => action(item.interestId, 'reject')} className="rounded-lg bg-slate-200 px-3 py-1 text-sm font-semibold">Reject</button>
          </div>
        </div>
      ))}
    </div>
  );
}
