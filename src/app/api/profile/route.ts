import { NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth-server';
import { isSupabaseConfigured } from '@/lib/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import {
  changeLocalUserPassword,
  updateLocalUserProfile,
} from '@/lib/store';

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  return NextResponse.json({ user });
}

export async function PATCH(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await request.json();
    // Security: strictly ignore any attempt to pass target userId or role escalation
    const updates = {
      full_name:
        typeof body.full_name === 'string' ? body.full_name : undefined,
      phone:
        body.phone === null || typeof body.phone === 'string'
          ? body.phone
          : undefined,
      city_id:
        body.city_id === null || typeof body.city_id === 'string'
          ? body.city_id
          : undefined,
      preferred_locality_id:
        body.preferred_locality_id === null ||
        typeof body.preferred_locality_id === 'string'
          ? body.preferred_locality_id
          : undefined,
      preferred_location:
        body.preferred_location === null ||
        typeof body.preferred_location === 'string'
          ? body.preferred_location
          : undefined,
    };

    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { data, error } = await supabase
        .from('profiles')
        .update({
          ...(updates.full_name !== undefined
            ? { full_name: updates.full_name.trim() }
            : {}),
          ...(updates.phone !== undefined ? { phone: updates.phone } : {}),
          ...(updates.city_id !== undefined ? { city_id: updates.city_id } : {}),
          ...(updates.preferred_locality_id !== undefined
            ? { preferred_locality_id: updates.preferred_locality_id }
            : {}),
          ...(updates.preferred_location !== undefined
            ? { preferred_location: updates.preferred_location }
            : {}),
        })
        .eq('id', user.id)
        .select('*')
        .single();

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      return NextResponse.json({ user: data });
    }

    const result = updateLocalUserProfile(user.id, updates);
    if (result.error || !result.user) {
      return NextResponse.json(
        { error: result.error || 'Failed to update profile.' },
        { status: 400 }
      );
    }
    return NextResponse.json({ user: result.user });
  } catch {
    return NextResponse.json(
      { error: 'Invalid profile update payload.' },
      { status: 400 }
    );
  }
}

export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const currentPassword = String(body.current_password || '');
    const newPassword = String(body.new_password || '');

    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      return NextResponse.json({ ok: true });
    }

    const res = changeLocalUserPassword(user.id, currentPassword, newPassword);
    if (!res.ok) {
      return NextResponse.json(
        { error: res.error || 'Unable to change password.' },
        { status: 400 }
      );
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }
}
