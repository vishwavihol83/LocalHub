import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { isSupabaseConfigured, getSiteUrl } from '@/lib/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import {
  getDefaultAvatarUrl,
  isValidAvatarPreference,
  MAX_AVATAR_BYTES,
} from '@/lib/avatars';
import {
  registerLocalUser,
  updateLocalUserAvatar,
  UPLOADS_DIR,
} from '@/lib/store';
import { createSessionToken, SESSION_COOKIE_NAME } from '@/lib/session';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const full_name = String(body.full_name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const phone = body.phone ? String(body.phone).trim() : undefined;
    const city_id = body.city_id ? String(body.city_id) : undefined;
    const role =
      body.role === 'business_owner' ? 'business_owner' : 'customer';
    const avatar_preference = isValidAvatarPreference(
      String(body.avatar_preference || '')
    )
      ? body.avatar_preference
      : 'neutral';
    const uploadedAvatarDataUrl =
      typeof body.uploaded_avatar_data_url === 'string'
        ? body.uploaded_avatar_data_url
        : null;

    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${getSiteUrl()}/api/auth/callback`,
          data: {
            full_name,
            phone,
            role,
            avatar_preference,
            avatar_type: avatar_preference,
            avatar_url: getDefaultAvatarUrl(avatar_preference),
          },
        },
      });
      if (error || !data.user) {
        return NextResponse.json(
          { error: error?.message || 'Registration failed.' },
          { status: 400 }
        );
      }

      return NextResponse.json({
        user: {
          id: data.user.id,
          full_name,
          email,
          role,
          avatar_preference,
          avatar_type: avatar_preference,
          avatar_url: getDefaultAvatarUrl(avatar_preference),
        },
        requiresEmailVerification: !data.session,
      });
    }

    const result = registerLocalUser({
      full_name,
      email,
      password,
      phone,
      city_id,
      role,
      avatar_preference,
      business_name: body.business_name,
      business_address: body.business_address,
      business_category_id: body.business_category_id,
      business_locality_id: body.business_locality_id,
    });

    if (result.error || !result.user) {
      return NextResponse.json(
        { error: result.error || 'Registration failed.' },
        { status: 400 }
      );
    }

    let finalUser = result.user;

    if (uploadedAvatarDataUrl) {
      const match = uploadedAvatarDataUrl.match(
        /^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/
      );
      if (match) {
        const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
        const buffer = Buffer.from(match[2], 'base64');
        if (buffer.length <= MAX_AVATAR_BYTES) {
          const userDir = path.join(UPLOADS_DIR, finalUser.id);
          if (!fs.existsSync(userDir)) fs.mkdirSync(userDir, { recursive: true });
          const filename = `avatar-${crypto.randomUUID().slice(0, 8)}.${ext}`;
          fs.writeFileSync(path.join(userDir, filename), buffer);
          const updated = updateLocalUserAvatar(finalUser.id, {
            avatar_type: 'uploaded',
            avatar_preference,
            avatar_url: `/api/uploads/${finalUser.id}/${filename}`,
          });
          if (updated.user) finalUser = updated.user;
        }
      }
    }

    const token = createSessionToken({
      userId: finalUser.id,
      email: finalUser.email,
      role: finalUser.role,
    });

    const response = NextResponse.json({ user: finalUser }, { status: 201 });
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
      secure: process.env.NODE_ENV === 'production',
    });
    return response;
  } catch {
    return NextResponse.json(
      { error: 'Invalid registration payload.' },
      { status: 400 }
    );
  }
}
