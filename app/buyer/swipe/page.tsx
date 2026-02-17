'use client';

import { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { PropertyCard as PropertyCardType } from '@/types';
import { SwipeCard } from '@/components/SwipeCard';

export default function SwipePage() {
  const [properties, setProperties] = useState<PropertyCardType[]>([]);
  const current = properties[0];

  const load = async () => {
    const data = await apiFetch<{ properties: PropertyCardType[] }>('/buyer/feed');
    setProperties(data.properties);
  };

  useEffect(() => {
    load();
  }, []);

  const swipe = async (direction: 'left' | 'right') => {
    if (!current) return;
    await apiFetch('/swipe', { method: 'POST', body: JSON.stringify({ propertyId: current._id, direction }) });
    setProperties((prev) => prev.slice(1));
  };

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <h1 className="text-2xl font-semibold">Swipe properties</h1>
      {current ? (
        <>
          <SwipeCard property={current} />
          <div className="grid grid-cols-2 gap-3">
            <button onClick={() => swipe('left')} className="rounded-xl bg-slate-200 px-4 py-3 font-semibold">Not for me</button>
            <button onClick={() => swipe('right')} className="rounded-xl bg-fuchsia-500 px-4 py-3 font-semibold text-white">Interested</button>
          </div>
        </>
      ) : (
        <p className="rounded-xl bg-white p-6 text-center shadow-sm">No more matching listings right now.</p>
      )}
    </div>
  );
}
