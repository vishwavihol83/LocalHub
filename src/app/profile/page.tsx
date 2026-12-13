'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Calendar,
  Camera,
  CheckCircle2,
  Edit3,
  KeyRound,
  LayoutDashboard,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Shield,
  Upload,
} from 'lucide-react';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { UserAvatar } from '@/components/avatar/UserAvatar';
import { AvatarPickerModal } from '@/components/avatar/AvatarPickerModal';
import { useLocalHub } from '@/components/providers/LocalHubProvider';

export default function ProfilePage() {
  const {
    user,
    authLoading,
    cities,
    localities,
    setUserDirect,
    openAuthModal,
    notify,
  } = useLocalHub();

  const [avatarModalOpen, setAvatarModalOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [cityId, setCityId] = useState('');
  const [localityId, setLocalityId] = useState('');
  const [preferredLocation, setPreferredLocation] = useState('');
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [passwordOpen, setPasswordOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  const startEditing = () => {
    if (!user) return;
    setFullName(user.full_name || '');
    setPhone(user.phone || '');
    setCityId(user.city_id || '');
    setLocalityId(user.preferred_locality_id || '');
    setPreferredLocation(user.preferred_location || '');
    setEditing(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSuccessMsg(null);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: fullName,
          phone: phone || null,
          city_id: cityId || null,
          preferred_locality_id: localityId || null,
          preferred_location: preferredLocation || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not update profile.');
      } else if (data.user) {
        setUserDirect(data.user);
        setEditing(false);
        setSuccessMsg('Your profile changes have been saved.');
        notify('Profile updated successfully!', 'success');
      }
    } catch {
      setErrorMsg('Network error while saving profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    if (newPassword !== confirmPassword) {
      setErrorMsg('New passwords do not match.');
      return;
    }
    setChangingPassword(true);
    try {
      const res = await fetch('/api/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not change password.');
      } else {
        setPasswordOpen(false);
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setSuccessMsg('Password changed successfully.');
        notify('Password updated!', 'success');
      }
    } catch {
      setErrorMsg('Network error while changing password.');
    } finally {
      setChangingPassword(false);
    }
  };

  const cityName = cities.find((c) => c.id === user?.city_id)?.name || 'Not set';
  const filteredLocalities = localities.filter(
    (l) => !cityId || l.city_id === cityId
  );

  const dashboardHref =
    user?.role === 'super_admin'
      ? '/dashboard/super-admin'
      : user?.role === 'admin'
      ? '/dashboard/admin'
      : user?.role === 'business_owner'
      ? '/dashboard/business'
      : '/dashboard/customer';

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FC]">
      <SiteHeader />

      <main className="flex-1 mx-auto w-full max-w-4xl px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        {authLoading ? (
          <div className="rounded-3xl border border-[#E8EDF5] bg-white p-12 text-center text-sm text-[#68748A]">
            Loading your profile...
          </div>
        ) : !user ? (
          <div className="rounded-3xl border border-[#E8EDF5] bg-white p-10 text-center space-y-4">
            <h1 className="text-2xl font-bold text-[#14264B]">
              Sign in to manage your LocalHub profile
            </h1>
            <p className="text-sm text-[#68748A] max-w-md mx-auto">
              Choose a personalized female, male, or neutral avatar, or upload
              and crop your own profile photograph.
            </p>
            <div className="flex justify-center gap-3">
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                className="rounded-xl bg-[#2457D6] px-6 py-2.5 text-sm font-bold text-white"
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => openAuthModal('signup')}
                className="rounded-xl border border-[#E8EDF5] px-6 py-2.5 text-sm font-bold text-[#14264B]"
              >
                Sign Up
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-[#14264B]">
                  My Profile
                </h1>
                <p className="text-sm text-[#68748A] mt-0.5">
                  Personalize your LocalHub avatar, photo, and account details
                </p>
              </div>
              <Link
                href={dashboardHref}
                className="inline-flex items-center gap-2 rounded-xl border border-[#E8EDF5] bg-white px-4 py-2 text-sm font-semibold text-[#14264B] hover:bg-[#EEF4FF]"
              >
                <LayoutDashboard className="h-4 w-4 text-[#2457D6]" />
                Back to Dashboard
              </Link>
            </div>

            {successMsg && (
              <div className="rounded-2xl border border-[#15966B]/30 bg-[#15966B]/10 px-4 py-3 text-sm font-medium text-[#15966B] flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            {errorMsg && (
              <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {errorMsg}
              </div>
            )}

            {/* Avatar & Header Card */}
            <div className="rounded-3xl border border-[#E8EDF5] bg-white p-6 sm:p-8 shadow-xs flex flex-col sm:flex-row items-center sm:items-start justify-between gap-6">
              <div className="flex flex-col sm:flex-row items-center gap-5 text-center sm:text-left">
                <div className="relative">
                  <UserAvatar
                    src={user.avatar_url}
                    name={user.full_name}
                    preference={user.avatar_preference}
                    size="xl"
                    className="ring-4 ring-[#EEF4FF]"
                  />
                  <button
                    type="button"
                    onClick={() => setAvatarModalOpen(true)}
                    className="absolute bottom-0 right-0 h-8 w-8 rounded-full bg-[#2457D6] text-white flex items-center justify-center shadow-md hover:bg-[#1D47B5]"
                    aria-label="Change photo"
                  >
                    <Camera className="h-4 w-4" />
                  </button>
                </div>

                <div>
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    <h2 className="text-xl font-extrabold text-[#14264B]">
                      {user.full_name}
                    </h2>
                    <span className="rounded-full bg-[#EEF4FF] px-2.5 py-0.5 text-[11px] font-bold uppercase text-[#2457D6]">
                      {user.role.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="text-sm text-[#68748A] mt-0.5">{user.email}</p>
                  <p className="text-xs text-[#68748A] mt-1.5">
                    Active Avatar:{' '}
                    <strong className="text-[#172033] capitalize">
                      {user.avatar_type === 'uploaded'
                        ? 'Custom Uploaded Photo'
                        : `${user.avatar_type} Avatar`}
                    </strong>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2.5 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => setAvatarModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8EDF5] bg-[#F7F9FC] px-4 py-2.5 text-sm font-semibold text-[#14264B] hover:bg-[#EEF4FF]"
                >
                  <Camera className="h-4 w-4 text-[#2457D6]" />
                  Change Avatar
                </button>
                <button
                  type="button"
                  onClick={() => setAvatarModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#2457D6] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1D47B5]"
                >
                  <Upload className="h-4 w-4" />
                  Upload Photo
                </button>
              </div>
            </div>

            {/* Profile Details Card */}
            <div className="rounded-3xl border border-[#E8EDF5] bg-white p-6 sm:p-8 shadow-xs">
              <div className="flex items-center justify-between pb-4 mb-6 border-b border-[#E8EDF5]">
                <h3 className="text-lg font-bold text-[#14264B]">
                  Personal Information
                </h3>
                {!editing && (
                  <button
                    type="button"
                    onClick={startEditing}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8EDF5] px-4 py-2 text-xs font-bold text-[#2457D6] hover:bg-[#EEF4FF]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit Profile
                  </button>
                )}
              </div>

              {editing ? (
                <form onSubmit={handleSaveProfile} className="space-y-4">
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
                        City
                      </label>
                      <select
                        value={cityId}
                        onChange={(e) => {
                          setCityId(e.target.value);
                          setLocalityId('');
                        }}
                        className="w-full rounded-xl border border-[#E8EDF5] bg-white px-3.5 py-2.5 text-sm focus:border-[#2457D6] focus:outline-none"
                      >
                        <option value="">Select City</option>
                        {cities.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}, {c.state}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#172033] mb-1">
                        Preferred Locality
                      </label>
                      <select
                        value={localityId}
                        onChange={(e) => {
                          setLocalityId(e.target.value);
                          const loc = localities.find(
                            (l) => l.id === e.target.value
                          );
                          const city = cities.find((c) => c.id === cityId);
                          if (loc && city) {
                            setPreferredLocation(`${loc.name}, ${city.name}`);
                          }
                        }}
                        className="w-full rounded-xl border border-[#E8EDF5] bg-white px-3.5 py-2.5 text-sm focus:border-[#2457D6] focus:outline-none"
                      >
                        <option value="">Select Area</option>
                        {filteredLocalities.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#172033] mb-1">
                      Preferred Location Label
                    </label>
                    <input
                      type="text"
                      value={preferredLocation}
                      onChange={(e) => setPreferredLocation(e.target.value)}
                      placeholder="e.g., SG Highway, Ahmedabad"
                      className="w-full rounded-xl border border-[#E8EDF5] px-3.5 py-2.5 text-sm focus:border-[#2457D6] focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap justify-end gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(false);
                        setFullName(user.full_name);
                        setPhone(user.phone || '');
                        setCityId(user.city_id || '');
                        setLocalityId(user.preferred_locality_id || '');
                        setPreferredLocation(user.preferred_location || '');
                      }}
                      className="rounded-xl border border-[#E8EDF5] px-5 py-2.5 text-sm font-semibold text-[#68748A]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#2457D6] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#1D47B5] disabled:opacity-60"
                    >
                      {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                      Save Changes
                    </button>
                  </div>
                </form>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-sm">
                  <div className="rounded-2xl bg-[#F7F9FC] p-4 border border-[#E8EDF5]">
                    <span className="text-xs font-semibold text-[#68748A]">
                      Full Name
                    </span>
                    <p className="font-bold text-[#172033] mt-1">
                      {user.full_name}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-[#F7F9FC] p-4 border border-[#E8EDF5]">
                    <span className="text-xs font-semibold text-[#68748A] flex items-center gap-1">
                      <Mail className="h-3.5 w-3.5" />
                      Email Address
                    </span>
                    <p className="font-bold text-[#172033] mt-1">{user.email}</p>
                  </div>

                  <div className="rounded-2xl bg-[#F7F9FC] p-4 border border-[#E8EDF5]">
                    <span className="text-xs font-semibold text-[#68748A] flex items-center gap-1">
                      <Phone className="h-3.5 w-3.5" />
                      Phone Number
                    </span>
                    <p className="font-bold text-[#172033] mt-1">
                      {user.phone || 'Not provided'}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-[#F7F9FC] p-4 border border-[#E8EDF5]">
                    <span className="text-xs font-semibold text-[#68748A] flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" />
                      City &amp; Preferred Location
                    </span>
                    <p className="font-bold text-[#172033] mt-1">
                      {user.preferred_location || cityName}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-[#F7F9FC] p-4 border border-[#E8EDF5]">
                    <span className="text-xs font-semibold text-[#68748A] flex items-center gap-1">
                      <Shield className="h-3.5 w-3.5" />
                      Account Role
                    </span>
                    <p className="font-bold text-[#2457D6] mt-1 capitalize">
                      {user.role.replace('_', ' ')}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-[#F7F9FC] p-4 border border-[#E8EDF5]">
                    <span className="text-xs font-semibold text-[#68748A] flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      Member Since
                    </span>
                    <p className="font-bold text-[#172033] mt-1">
                      {new Date(user.created_at).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                      })}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Security / Change Password Card */}
            <div className="rounded-3xl border border-[#E8EDF5] bg-white p-6 sm:p-8 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold text-[#14264B] flex items-center gap-2">
                    <KeyRound className="h-5 w-5 text-[#2457D6]" />
                    Account Security
                  </h3>
                  <p className="text-xs text-[#68748A] mt-0.5">
                    Update your password to keep your account secure
                  </p>
                </div>
                {!passwordOpen && (
                  <button
                    type="button"
                    onClick={() => setPasswordOpen(true)}
                    className="rounded-xl border border-[#E8EDF5] px-4 py-2 text-xs font-bold text-[#14264B] hover:bg-[#F7F9FC]"
                  >
                    Change Password
                  </button>
                )}
              </div>

              {passwordOpen && (
                <form
                  onSubmit={handleChangePassword}
                  className="mt-5 pt-5 border-t border-[#E8EDF5] grid grid-cols-1 sm:grid-cols-3 gap-4"
                >
                  <input
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Current password"
                    className="rounded-xl border border-[#E8EDF5] px-3.5 py-2.5 text-sm"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="New password (min 6)"
                    className="rounded-xl border border-[#E8EDF5] px-3.5 py-2.5 text-sm"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm new password"
                    className="rounded-xl border border-[#E8EDF5] px-3.5 py-2.5 text-sm"
                  />
                  <div className="sm:col-span-3 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setPasswordOpen(false)}
                      className="rounded-xl border border-[#E8EDF5] px-4 py-2 text-sm font-semibold text-[#68748A]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={changingPassword}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#2457D6] px-5 py-2 text-sm font-bold text-white"
                    >
                      {changingPassword && (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      )}
                      Update Password
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}
      </main>

      {user && (
        <AvatarPickerModal
          isOpen={avatarModalOpen}
          user={user}
          onClose={() => setAvatarModalOpen(false)}
          onUpdated={(updatedUser) => {
            setUserDirect(updatedUser);
            setSuccessMsg('Profile avatar updated successfully.');
            notify('Profile avatar updated!', 'success');
          }}
        />
      )}

      <SiteFooter />
    </div>
  );
}
