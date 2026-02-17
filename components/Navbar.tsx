'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { authStore } from '@/lib/clientAuth';
import { AuthUser } from '@/types';

export function Navbar() {
  const [user, setUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    setUser(authStore.getUser());
  }, []);

  return (
    <nav className="border-b bg-white/90 backdrop-blur">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-3">
        <Link href="/" className="font-bold text-fuchsia-600">
          Real.ai
        </Link>
        <div className="flex items-center gap-4 text-sm">
          {user ? (
            <>
              <Link href="/matches">Matches</Link>
              {user.role === 'buyer' ? <Link href="/buyer/swipe">Swipe</Link> : <Link href="/seller/interests">Interests</Link>}
              <button
                className="rounded-lg bg-slate-200 px-3 py-1"
                onClick={() => {
                  authStore.clear();
                  setUser(null);
                  window.location.href = '/';
                }}
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <Link href="/login">Login</Link>
              <Link href="/register" className="rounded-lg bg-amber-400 px-3 py-1 font-medium">
                Register
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
