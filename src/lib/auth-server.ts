import { cookies } from 'next/headers';
import { isSupabaseConfigured } from './env';
import { createSupabaseServerClient } from './supabase/server';
import { getLocalSessionFromCookies } from './session';
import { getLocalUserById, getDb, saveDb } from './store';
import { getDefaultAvatarUrl } from './avatars';
import type { AvatarPreference, UserProfile, UserRole } from './types';

export async function getAuthenticatedUser(): Promise<UserProfile | null> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createSupabaseServerClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return null;

      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();

      if (profile) {
        return profile as UserProfile;
      }

      const pref =
        (user.user_metadata?.avatar_preference as AvatarPreference) || 'neutral';
      return {
        id: user.id,
        full_name:
          user.user_metadata?.full_name || user.email?.split('@')[0] || 'User',
        email: user.email || '',
        phone: user.user_metadata?.phone || null,
        city_id: null,
        preferred_locality_id: null,
        preferred_location: null,
        role: (user.user_metadata?.role as UserRole) || 'customer',
        avatar_url: user.user_metadata?.avatar_url || getDefaultAvatarUrl(pref),
        avatar_type: pref,
        avatar_preference: pref,
        is_active: true,
        created_at: user.created_at,
        updated_at: user.updated_at || user.created_at,
      };
    } catch {
      return null;
    }
  }

  const session = await getLocalSessionFromCookies();
  if (!session) return null;
  const profile = getLocalUserById(session.userId);
  if (!profile || !profile.is_active) return null;
  return profile;
}

export async function requireRole(
  allowedRoles: UserRole[]
): Promise<{ user: UserProfile } | { error: string; status: number }> {
  const user = await getAuthenticatedUser();
  if (!user) {
    return { error: 'Authentication required.', status: 401 };
  }
  if (!allowedRoles.includes(user.role)) {
    return { error: 'Insufficient permissions for this action.', status: 403 };
  }
  return { user };
}

export function getDashboardPathForRole(role: UserRole): string {
  switch (role) {
    case 'super_admin':
      return '/dashboard/super-admin';
    case 'admin':
      return '/dashboard/admin';
    case 'business_owner':
      return '/dashboard/business';
    case 'customer':
    default:
      return '/dashboard/customer';
  }
}

export async function getLocationPreferenceCookie(): Promise<{
  citySlug: string;
  localitySlug: string | null;
  radiusKm: number;
  lat: number | null;
  lng: number | null;
}> {
  const cookieStore = await cookies();
  const raw = cookieStore.get('localhub_location')?.value;
  if (raw) {
    try {
      const parsed = JSON.parse(decodeURIComponent(raw));
      return {
        citySlug: parsed.citySlug || 'ahmedabad',
        localitySlug: parsed.localitySlug || null,
        radiusKm: Number(parsed.radiusKm) || 15,
        lat: typeof parsed.lat === 'number' ? parsed.lat : null,
        lng: typeof parsed.lng === 'number' ? parsed.lng : null,
      };
    } catch {
      // ignore invalid cookie
    }
  }
  return {
    citySlug: 'ahmedabad',
    localitySlug: null,
    radiusKm: 15,
    lat: null,
    lng: null,
  };
}

export function ensureDemoAdminSeeded(): void {
  const db = getDb();
  saveDb(db);
}
