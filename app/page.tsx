import Link from 'next/link';

export default function HomePage() {
  return (
    <div className="space-y-8 text-center">
      <div className="space-y-3">
        <h1 className="text-4xl font-bold tracking-tight">Real.ai</h1>
        <p className="mx-auto max-w-2xl text-slate-600">
          Swipe-worthy real estate matching that keeps buyer decisions frictionless while giving sellers a simple,
          reliable strength signal.
        </p>
      </div>
      <div className="mx-auto grid max-w-xl gap-4 sm:grid-cols-2">
        <Link href="/register?role=buyer" className="rounded-2xl bg-cyan-500 px-6 py-6 text-xl font-semibold text-white shadow-sm transition hover:opacity-90">
          I&apos;m a Buyer
        </Link>
        <Link href="/register?role=seller" className="rounded-2xl bg-fuchsia-500 px-6 py-6 text-xl font-semibold text-white shadow-sm transition hover:opacity-90">
          I&apos;m a Seller
        </Link>
      </div>
      <p className="text-sm text-slate-500">Create an account to start swiping or reviewing qualified buyer interest.</p>
    </div>
  );
}
