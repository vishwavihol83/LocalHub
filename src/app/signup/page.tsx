'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Building2, Check, Loader2, Upload, User as UserIcon } from 'lucide-react';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { useLocalHub } from '@/components/providers/LocalHubProvider';
import { DEFAULT_AVATAR_OPTIONS, MAX_AVATAR_BYTES } from '@/lib/avatars';
import type { AvatarPreference } from '@/lib/types';

function SignupFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, cities, categories, setUserDirect, refreshAuth, notify } =
    useLocalHub();

  const [role, setRole] = useState<'customer' | 'business_owner'>(
    searchParams.get('role') === 'business_owner' ? 'business_owner' : 'customer'
  );
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [cityId, setCityId] = useState('');
  const [password, setPassword] = useState('');
  const [avatarPref, setAvatarPref] = useState<AvatarPreference>('neutral');
  const [uploadedPreview, setUploadedPreview] = useState<string | null>(null);
  const [businessName, setBusinessName] = useState('');
  const [businessAddress, setBusinessAddress] = useState('');
  const [businessCategoryId, setBusinessCategoryId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (user) {
      router.replace(
        user.role === 'business_owner'
          ? '/dashboard/business'
          : '/dashboard/customer'
      );
    }
  }, [user, router]);

  const effectiveCityId = cityId || cities[0]?.id || '';
  const effectiveBusinessCategoryId = businessCategoryId || categories[0]?.id || '';

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Please upload a JPG, JPEG, PNG, or WEBP image.');
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setError('Profile photo must be 2 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 320;
        canvas.height = 320;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const scale = Math.max(320 / img.naturalWidth, 320 / img.naturalHeight);
        const w = img.naturalWidth * scale;
        const h = img.naturalHeight * scale;
        ctx.drawImage(img, (320 - w) / 2, (320 - h) / 2, w, h);
        setUploadedPreview(canvas.toDataURL('image/webp', 0.9));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setInfoMessage(null);

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: fullName,
          email,
          phone,
          city_id: effectiveCityId,
          password,
          role,
          avatar_preference: avatarPref,
          uploaded_avatar_data_url: uploadedPreview,
          business_name: role === 'business_owner' ? businessName : undefined,
          business_address:
            role === 'business_owner' ? businessAddress : undefined,
          business_category_id:
            role === 'business_owner' ? effectiveBusinessCategoryId : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not create account.');
      } else if (data.requiresEmailVerification) {
        setInfoMessage(
          'Account created! Please check your email inbox to confirm your address.'
        );
      } else if (data.user) {
        setUserDirect(data.user);
        await refreshAuth();
        notify('Welcome to LocalHub!', 'success');
      }
    } catch {
      setError('Network error during registration.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-xl rounded-3xl border border-[#E8EDF5] bg-white p-6 sm:p-8 shadow-sm space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#14264B]">
          Create Your LocalHub Account
        </h1>
        <p className="text-sm text-[#68748A] mt-1">
          Save local offers, personalize your avatar, or promote your business.
        </p>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {infoMessage && (
        <div className="rounded-xl bg-[#EEF4FF] border border-[#2457D6]/25 px-4 py-3 text-sm text-[#14264B]">
          {infoMessage}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setRole('customer')}
            className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-sm font-semibold ${
              role === 'customer'
                ? 'border-[#2457D6] bg-[#EEF4FF] text-[#2457D6]'
                : 'border-[#E8EDF5] text-[#68748A]'
            }`}
          >
            <UserIcon className="h-4 w-4" />
            Customer
          </button>
          <button
            type="button"
            onClick={() => setRole('business_owner')}
            className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-sm font-semibold ${
              role === 'business_owner'
                ? 'border-[#2457D6] bg-[#EEF4FF] text-[#2457D6]'
                : 'border-[#E8EDF5] text-[#68748A]'
            }`}
          >
            <Building2 className="h-4 w-4" />
            Business Owner
          </button>
        </div>

        {/* Smart Avatar Picker */}
        <div>
          <label className="block text-xs font-semibold text-[#172033] mb-2">
            Select Your Profile Avatar (Female, Male, Neutral, or Upload Photo)
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {DEFAULT_AVATAR_OPTIONS.map((opt) => {
              const selected = !uploadedPreview && avatarPref === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setUploadedPreview(null);
                    setAvatarPref(opt.id);
                  }}
                  className={`relative flex flex-col items-center rounded-xl border p-3 transition-all ${
                    selected
                      ? 'border-[#2457D6] bg-[#EEF4FF]/70 ring-2 ring-[#2457D6]/20'
                      : 'border-[#E8EDF5] hover:border-[#2457D6]/40'
                  }`}
                >
                  {selected && (
                    <span className="absolute top-1.5 right-1.5 h-4 w-4 rounded-full bg-[#15966B] text-white flex items-center justify-center">
                      <Check className="h-2.5 w-2.5" />
                    </span>
                  )}
                  <img
                    src={opt.url}
                    alt={opt.label}
                    className="h-12 w-12 rounded-full object-cover mb-1.5"
                  />
                  <span className="text-xs font-semibold text-[#172033]">
                    {opt.label}
                  </span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className={`flex flex-col items-center justify-center rounded-xl border border-dashed p-3 transition-all ${
                uploadedPreview
                  ? 'border-[#2457D6] bg-[#EEF4FF]/70'
                  : 'border-[#2457D6]/40 hover:bg-[#F7F9FC]'
              }`}
            >
              {uploadedPreview ? (
                <img
                  src={uploadedPreview}
                  alt="Uploaded preview"
                  className="h-12 w-12 rounded-full object-cover mb-1.5"
                />
              ) : (
                <div className="h-12 w-12 rounded-full bg-[#EEF4FF] text-[#2457D6] flex items-center justify-center mb-1.5">
                  <Upload className="h-5 w-5" />
                </div>
              )}
              <span className="text-xs font-semibold text-[#2457D6] text-center">
                {uploadedPreview ? 'Photo Ready' : 'Upload My Own Photo'}
              </span>
            </button>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/jpg,image/png,image/webp"
            className="hidden"
            onChange={handlePhotoUpload}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#172033] mb-1">
              Full Name
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g., Vishwa Patel"
              className="w-full rounded-xl border border-[#E8EDF5] px-3.5 py-2.5 text-sm focus:border-[#2457D6] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#172033] mb-1">
              Phone Number
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98xxx xxxxx"
              className="w-full rounded-xl border border-[#E8EDF5] px-3.5 py-2.5 text-sm focus:border-[#2457D6] focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#172033] mb-1">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-[#E8EDF5] px-3.5 py-2.5 text-sm focus:border-[#2457D6] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#172033] mb-1">
              City
            </label>
            <select
              value={effectiveCityId}
              onChange={(e) => setCityId(e.target.value)}
              className="w-full rounded-xl border border-[#E8EDF5] bg-white px-3.5 py-2.5 text-sm focus:border-[#2457D6] focus:outline-none"
            >
              {cities.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}, {c.state}
                </option>
              ))}
            </select>
          </div>
        </div>

        {role === 'business_owner' && (
          <div className="rounded-2xl bg-[#F7F9FC] border border-[#E8EDF5] p-4 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-[#2457D6]">
              Business Details
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="Business Name"
                className="w-full rounded-xl border border-[#E8EDF5] bg-white px-3.5 py-2 text-sm"
              />
              <select
                value={effectiveBusinessCategoryId}
                onChange={(e) => setBusinessCategoryId(e.target.value)}
                className="w-full rounded-xl border border-[#E8EDF5] bg-white px-3.5 py-2 text-sm"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
            <input
              type="text"
              required
              value={businessAddress}
              onChange={(e) => setBusinessAddress(e.target.value)}
              placeholder="Full Store Address (e.g., Kudasan, Gandhinagar)"
              className="w-full rounded-xl border border-[#E8EDF5] bg-white px-3.5 py-2 text-sm"
            />
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-[#172033] mb-1">
            Password
          </label>
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Minimum 6 characters"
            className="w-full rounded-xl border border-[#E8EDF5] px-3.5 py-2.5 text-sm focus:border-[#2457D6] focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#2457D6] py-3 text-sm font-bold text-white hover:bg-[#1D47B5] disabled:opacity-60"
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          Create Account
        </button>
      </form>

      <p className="text-center text-xs text-[#68748A]">
        Already have an account?{' '}
        <Link href="/login" className="font-bold text-[#2457D6] hover:underline">
          Log In
        </Link>
      </p>
    </div>
  );
}

export default function SignupPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FC]">
      <SiteHeader />
      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <Suspense fallback={<div className="text-sm text-[#68748A]">Loading...</div>}>
          <SignupFormContent />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}
