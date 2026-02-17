'use client';

import { FormEvent, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import { authStore } from '@/lib/clientAuth';
import { UserRole } from '@/types';

export function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const router = useRouter();
  const params = useSearchParams();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>((params.get('role') as UserRole) || 'buyer');
  const [error, setError] = useState('');

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const path = mode === 'register' ? '/auth/register' : '/auth/login';
      const payload = mode === 'register' ? { name, email, password, role } : { email, password };
      const data = await apiFetch<{ token: string; user: { id: string; name: string; email: string; role: UserRole } }>(path, {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      authStore.setSession(data.token, data.user);
      if (data.user.role === 'buyer') {
        router.push('/buyer/onboarding');
      } else {
        router.push('/seller/properties');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to authenticate');
    }
  };

  return (
    <form onSubmit={onSubmit} className="mx-auto max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-sm">
      <h1 className="text-2xl font-semibold">{mode === 'register' ? 'Create account' : 'Welcome back'}</h1>
      {mode === 'register' && (
        <input className="w-full rounded-xl border px-3 py-2" placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} required />
      )}
      <input className="w-full rounded-xl border px-3 py-2" placeholder="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
      <input className="w-full rounded-xl border px-3 py-2" placeholder="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
      {mode === 'register' && (
        <select className="w-full rounded-xl border px-3 py-2" value={role} onChange={(e) => setRole(e.target.value as UserRole)}>
          <option value="buyer">Buyer</option>
          <option value="seller">Seller</option>
        </select>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button className="w-full rounded-xl bg-cyan-500 px-4 py-2 font-semibold text-white">{mode === 'register' ? 'Register' : 'Login'}</button>
    </form>
  );
}
