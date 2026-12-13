'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Loader2, Mail } from 'lucide-react';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error || 'Request failed.');
      else setMessage(data.message);
    } catch {
      setError('Network error.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FC]">
      <SiteHeader />
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-3xl border border-[#E8EDF5] bg-white p-6 sm:p-8 shadow-sm space-y-5">
          <div>
            <h1 className="text-2xl font-extrabold text-[#14264B]">
              Reset Password
            </h1>
            <p className="text-sm text-[#68748A] mt-1">
              Enter the email linked to your LocalHub account.
            </p>
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}
          {message && (
            <div className="rounded-xl bg-[#EEF4FF] border border-[#2457D6]/25 px-4 py-3 text-sm text-[#14264B]">
              {message}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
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
            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#2457D6] py-3 text-sm font-bold text-white hover:bg-[#1D47B5]"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Send Reset Instructions
            </button>
          </form>

          <p className="text-center text-xs text-[#68748A]">
            Remembered your password?{' '}
            <Link href="/login" className="font-bold text-[#2457D6] hover:underline">
              Back to Login
            </Link>
          </p>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
