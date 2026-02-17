import { PropertyCard } from '@/types';

export function SwipeCard({ property }: { property: PropertyCard }) {
  return (
    <div className="rounded-3xl bg-white p-4 shadow">
      <img src={property.images[0] || 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=1200'} alt={property.title} className="h-64 w-full rounded-2xl object-cover" />
      <div className="mt-4 space-y-2">
        <h3 className="text-xl font-semibold">{property.title}</h3>
        <p className="text-sm text-slate-500">{property.location}</p>
        <p className="text-lg font-bold text-fuchsia-600">${property.price.toLocaleString()}</p>
        <p className="text-sm text-slate-600">{property.description}</p>
        <div className="flex flex-wrap gap-2">
          {property.amenities.map((item) => (
            <span key={item} className="rounded-full bg-slate-100 px-2 py-1 text-xs">
              {item}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
