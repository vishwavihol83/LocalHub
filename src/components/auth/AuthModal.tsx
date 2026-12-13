'use client';

import React, { useRef, useState } from 'react';
import {
  Building2,
  Check,
  Loader2,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  Upload,
  User as UserIcon,
  X,
} from 'lucide-react';
import { LocalHubLogo } from '@/components/brand/LocalHubLogo';
import { DEFAULT_AVATAR_OPTIONS, MAX_AVATAR_BYTES } from '@/lib/avatars';
import type { AvatarPreference, UserProfile } from '@/lib/types';

interface AuthModalProps {
  isOpen: boolean;
  initialMode?: 'login' | 'signup' | 'forgot';
  promptMessage?: string;
  onClose: () => void;
  onSuccess: (user: UserProfile) => void;
}

const DEMO_ACCOUNTS = [
  {
    label: 'Customer (Aarav)',
    email: 'aarav@localhub.demo',
    role: 'Customer',
  },
  {
    label: 'Business Owner (Rohan)',
    email: 'owner@localhub.demo',
    role: 'Business',
  },
  {
    label: 'Admin (Kavya)',
    email: 'admin@localhub.demo',
    role: 'Admin',
  },
  {
    label: 'Super Admin (Devansh)',
    email: 'superadmin@localhub.demo',
    role: 'Super Admin',
  },
];

export function AuthModal(props: AuthModalProps) {
  if (!props.isOpen) return null;
  return <AuthModalInner key={props.initialMode || 'login'} {...props} />;
}

function AuthModalInner({
  initialMode = 'login',
  promptMessage,
  onClose,
  onSuccess,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<'customer' | 'business_owner'>('customer');
  const [businessName, setBusinessName] = useState('');
  const [businessAddress, setBusinessAddress] = useState('');
  const [avatarPref, setAvatarPref] = useState<AvatarPreference>('neutral');
  const [uploadedPreview, setUploadedPreview] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handlePhotoUploadOnSignup = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Unsupported image format. Please choose JPG, PNG, or WEBP.');
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setError('Image must be 2 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      // Resize cleanly to square 320x320 WEBP/PNG data URL via canvas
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

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Invalid credentials.');
      } else if (data.user) {
        onSuccess(data.user);
      }
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickDemoLogin = async (demoEmail: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: demoEmail, password: 'Demo@1234' }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Demo login failed.');
      } else if (data.user) {
        onSuccess(data.user);
      }
    } catch {
      setError('Network error.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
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
          password,
          phone,
          role,
          avatar_preference: avatarPref,
          uploaded_avatar_data_url: uploadedPreview,
          business_name: role === 'business_owner' ? businessName : undefined,
          business_address:
            role === 'business_owner' ? businessAddress : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Registration failed.');
      } else if (data.requiresEmailVerification) {
        setInfoMessage(
          'Account created! Please check your email inbox to verify your account before signing in.'
        );
      } else if (data.user) {
        onSuccess(data.user);
      }
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setInfoMessage(null);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to process request.');
      } else {
        setInfoMessage(data.message);
      }
    } catch {
      setError('Network error.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#14264B]/65 backdrop-blur-sm p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="LocalHub Authentication"
    >
      <div className="relative w-full max-w-lg rounded-2xl bg-white border border-[#E8EDF5] shadow-2xl overflow-hidden my-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E8EDF5] bg-[#F7F9FC]">
          <LocalHubLogo href="#" size="sm" />
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#68748A] hover:bg-white hover:text-[#172033]"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 max-h-[82vh] overflow-y-auto space-y-5">
          {promptMessage && (
            <div className="rounded-xl bg-[#EEF4FF] border border-[#2457D6]/20 px-4 py-3 text-sm font-medium text-[#14264B] flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 text-[#2457D6] shrink-0" />
              <span>{promptMessage}</span>
            </div>
          )}

          {/* Mode Tabs */}
          {mode !== 'forgot' && (
            <div className="grid grid-cols-2 rounded-xl bg-[#F7F9FC] p-1 border border-[#E8EDF5]">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                  setInfoMessage(null);
                }}
                className={`rounded-lg py-2 text-sm font-semibold transition-all ${
                  mode === 'login'
                    ? 'bg-white text-[#14264B] shadow-sm'
                    : 'text-[#68748A] hover:text-[#172033]'
                }`}
              >
                Log In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setError(null);
                  setInfoMessage(null);
                }}
                className={`rounded-lg py-2 text-sm font-semibold transition-all ${
                  mode === 'signup'
                    ? 'bg-white text-[#14264B] shadow-sm'
                    : 'text-[#68748A] hover:text-[#172033]'
                }`}
              >
                Create Account
              </button>
            </div>
          )}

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

          {mode === 'login' && (
            <>
              <form onSubmit={handleLogin} className="space-y-4">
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
                      className="w-full rounded-xl border border-[#E8EDF5] bg-white pl-10 pr-4 py-2.5 text-sm text-[#172033] focus:border-[#2457D6] focus:outline-none focus:ring-2 focus:ring-[#2457D6]/15"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-[#172033]">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => setMode('forgot')}
                      className="text-xs font-semibold text-[#2457D6] hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="h-4 w-4 text-[#68748A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full rounded-xl border border-[#E8EDF5] bg-white pl-10 pr-4 py-2.5 text-sm text-[#172033] focus:border-[#2457D6] focus:outline-none focus:ring-2 focus:ring-[#2457D6]/15"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#2457D6] py-2.5 text-sm font-semibold text-white hover:bg-[#1D47B5] transition-colors disabled:opacity-60"
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  Sign In to LocalHub
                </button>
              </form>

              <div className="pt-4 border-t border-[#E8EDF5]">
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#68748A]">
                    Demo Sandbox Accounts
                  </span>
                  <span className="rounded-full bg-[#EEF4FF] px-2 py-0.5 text-[10px] font-bold text-[#2457D6]">
                    DEMO
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {DEMO_ACCOUNTS.map((acc) => (
                    <button
                      key={acc.email}
                      type="button"
                      disabled={loading}
                      onClick={() => handleQuickDemoLogin(acc.email)}
                      className="text-left rounded-xl border border-[#E8EDF5] bg-[#F7F9FC] px-3 py-2 hover:border-[#2457D6]/40 hover:bg-[#EEF4FF]/60 transition-colors"
                    >
                      <div className="text-xs font-semibold text-[#172033]">
                        {acc.label}
                      </div>
                      <div className="text-[11px] text-[#68748A] truncate">
                        {acc.email}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {mode === 'signup' && (
            <form onSubmit={handleSignup} className="space-y-4">
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setRole('customer')}
                  className={`flex items-center justify-center gap-2 rounded-xl border p-2.5 text-xs font-semibold transition-all ${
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
                  className={`flex items-center justify-center gap-2 rounded-xl border p-2.5 text-xs font-semibold transition-all ${
                    role === 'business_owner'
                      ? 'border-[#2457D6] bg-[#EEF4FF] text-[#2457D6]'
                      : 'border-[#E8EDF5] text-[#68748A]'
                  }`}
                >
                  <Building2 className="h-4 w-4" />
                  Business Owner
                </button>
              </div>

              {/* Smart Avatar Picker on Signup */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-semibold text-[#172033]">
                    Choose Your Profile Avatar (Optional)
                  </label>
                  <span className="text-[11px] text-[#68748A]">
                    Change anytime in My Profile
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {DEFAULT_AVATAR_OPTIONS.map((opt) => {
                    const active = !uploadedPreview && avatarPref === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setUploadedPreview(null);
                          setAvatarPref(opt.id);
                        }}
                        className={`relative flex flex-col items-center rounded-xl border p-2 transition-all ${
                          active
                            ? 'border-[#2457D6] bg-[#EEF4FF]/70 ring-1 ring-[#2457D6]'
                            : 'border-[#E8EDF5] hover:border-[#2457D6]/40'
                        }`}
                      >
                        {active && (
                          <span className="absolute top-1 right-1 h-4 w-4 rounded-full bg-[#15966B] text-white flex items-center justify-center">
                            <Check className="h-2.5 w-2.5" />
                          </span>
                        )}
                        <img
                          src={opt.url}
                          alt={opt.label}
                          className="h-10 w-10 rounded-full object-cover mb-1"
                        />
                        <span className="text-[11px] font-medium text-[#172033] leading-tight text-center">
                          {opt.label.replace(' Avatar', '')}
                        </span>
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className={`relative flex flex-col items-center justify-center rounded-xl border border-dashed p-2 transition-all ${
                      uploadedPreview
                        ? 'border-[#2457D6] bg-[#EEF4FF]/70'
                        : 'border-[#2457D6]/40 hover:bg-[#F7F9FC]'
                    }`}
                  >
                    {uploadedPreview ? (
                      <img
                        src={uploadedPreview}
                        alt="Uploaded preview"
                        className="h-10 w-10 rounded-full object-cover mb-1"
                      />
                    ) : (
                      <div className="h-10 w-10 rounded-full bg-[#EEF4FF] text-[#2457D6] flex items-center justify-center mb-1">
                        <Upload className="h-4 w-4" />
                      </div>
                    )}
                    <span className="text-[11px] font-medium text-[#2457D6] leading-tight text-center">
                      {uploadedPreview ? 'Photo Ready' : 'Upload Photo'}
                    </span>
                  </button>
                </div>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/jpg,image/png,image/webp"
                  className="hidden"
                  onChange={handlePhotoUploadOnSignup}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                    className="w-full rounded-xl border border-[#E8EDF5] px-3.5 py-2 text-sm focus:border-[#2457D6] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172033] mb-1">
                    Phone Number
                  </label>
                  <div className="relative">
                    <Phone className="h-3.5 w-3.5 text-[#68748A] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98xxx xxxxx"
                      className="w-full rounded-xl border border-[#E8EDF5] pl-8 pr-3 py-2 text-sm focus:border-[#2457D6] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {role === 'business_owner' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl bg-[#F7F9FC] p-3 border border-[#E8EDF5]">
                  <div>
                    <label className="block text-xs font-semibold text-[#172033] mb-1">
                      Business Name
                    </label>
                    <input
                      type="text"
                      required
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      placeholder="e.g., Aroma Studio Cafe"
                      className="w-full rounded-xl border border-[#E8EDF5] bg-white px-3 py-2 text-sm focus:border-[#2457D6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#172033] mb-1">
                      Business Address
                    </label>
                    <input
                      type="text"
                      required
                      value={businessAddress}
                      onChange={(e) => setBusinessAddress(e.target.value)}
                      placeholder="e.g., SG Highway, Ahmedabad"
                      className="w-full rounded-xl border border-[#E8EDF5] bg-white px-3 py-2 text-sm focus:border-[#2457D6] focus:outline-none"
                    />
                  </div>
                </div>
              )}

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
                  className="w-full rounded-xl border border-[#E8EDF5] px-3.5 py-2 text-sm focus:border-[#2457D6] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#172033] mb-1">
                  Password (min. 6 characters)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a secure password"
                  className="w-full rounded-xl border border-[#E8EDF5] px-3.5 py-2 text-sm focus:border-[#2457D6] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#2457D6] py-2.5 text-sm font-semibold text-white hover:bg-[#1D47B5] transition-colors disabled:opacity-60"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                Create LocalHub Account
              </button>
            </form>
          )}

          {mode === 'forgot' && (
            <form onSubmit={handleForgot} className="space-y-4">
              <div>
                <h3 className="text-base font-bold text-[#172033]">
                  Reset your password
                </h3>
                <p className="text-xs text-[#68748A] mt-1">
                  Enter your account email to receive reset instructions.
                </p>
              </div>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-[#E8EDF5] px-3.5 py-2.5 text-sm focus:border-[#2457D6] focus:outline-none"
              />
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className="rounded-xl border border-[#E8EDF5] px-4 py-2.5 text-sm font-semibold text-[#68748A]"
                >
                  Back to Login
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#2457D6] py-2.5 text-sm font-semibold text-white hover:bg-[#1D47B5] disabled:opacity-60"
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  Send Reset Link
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
