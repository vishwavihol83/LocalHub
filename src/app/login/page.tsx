'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2, Lock, Mail } from 'lucide-react';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { useLocalHub } from '@/components/providers/LocalHubProvider';

const DEMO_USERS = [
  { label: 'Customer (Aarav Patel)', email: 'aarav@localhub.demo' },
  { label: 'Business Owner (Rohan Mehta)', email: 'owner@localhub.demo' },
  { label: 'Admin (Kavya Desai)', email: 'admin@localhub.demo' },
  { label: 'Super Admin (Devansh Joshi)', email: 'superadmin@localhub.demo' },
];

export default function LoginPage() {
  const router = useRouter();
  const { user, setUserDirect, refreshAuth, notify } = useLocalHub();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      const dest =
        user.role === 'super_admin'
          ? '/dashboard/super-admin'
          : user.role === 'admin'
          ? '/dashboard/admin'
          : user.role === 'business_owner'
          ? '/dashboard/business'
          : '/dashboard/customer';
      router.replace(dest);
    }
  }, [user, router]);

  const submitLogin = async (loginEmail: string, loginPass: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: loginEmail, password: loginPass }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Invalid credentials.');
      } else if (data.user) {
        setUserDirect(data.user);
        await refreshAuth();
        notify(`Signed in as ${data.user.full_name}`, 'success');
      }
    } catch {
      setError('Network error while signing in.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FC]">
      <SiteHeader />
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-3xl border border-[#E8EDF5] bg-white p-6 sm:p-8 shadow-sm space-y-6">
          <div>
            <h1 className="text-2xl font-extrabold text-[#14264B]">
              Welcome back to LocalHub
            </h1>
            <p className="text-sm text-[#68748A] mt-1">
              Sign in to manage favourites, profile, or your business offers.
            </p>
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitLogin(email, password);
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-xs font-semibold text-[#172033] mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-[#68748A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-[#E8EDF5] pl-10 pr-4 py-2.5 text-sm focus:border-[#2457D6] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-[#172033]">
                  Password
                </label>
                <Link
                  href="/forgot-password"
                  className="text-xs font-semibold text-[#2457D6] hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="h-4 w-4 text-[#68748A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full rounded-xl border border-[#E8EDF5] pl-10 pr-4 py-2.5 text-sm focus:border-[#2457D6] focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#2457D6] py-3 text-sm font-bold text-white hover:bg-[#1D47B5] disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Sign In
            </button>
          </form>

          <div className="pt-4 border-t border-[#E8EDF5]">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#68748A]">
                Quick Demo Accounts
              </span>
              <span className="rounded-full bg-[#EEF4FF] px-2 py-0.5 text-[10px] font-bold text-[#2457D6]">
                DEMO
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {DEMO_USERS.map((d) => (
                <button
                  key={d.email}
                  type="button"
                  disabled={loading}
                  onClick={() => submitLogin(d.email, 'Demo@1234')}
                  className="text-left rounded-xl border border-[#E8EDF5] bg-[#F7F9FC] px-3 py-2 hover:border-[#2457D6]/40"
                >
                  <div className="text-xs font-semibold text-[#172033]">
                    {d.label}
                  </div>
                  <div className="text-[11px] text-[#68748A] truncate">
                    {d.email}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <p className="text-center text-xs text-[#68748A]">
            New to LocalHub?{' '}
            <Link href="/signup" className="font-bold text-[#2457D6] hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
