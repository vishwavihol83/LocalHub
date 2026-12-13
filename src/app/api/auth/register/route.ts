import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { isSupabaseConfigured, getSiteUrl } from '@/lib/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import {
  getDefaultAvatarUrl,
  isValidAvatarPreference,
  MAX_AVATAR_BYTES,
} from '@/lib/avatars';
import { slugify } from '@/lib/lifecycle';
import {
  canUseLocalDiskStorage,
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

      let finalAvatarUrl = getDefaultAvatarUrl(avatar_preference);
      let finalAvatarType: 'female' | 'male' | 'neutral' | 'uploaded' =
        avatar_preference;

      // If user uploaded a cropped photo during signup and admin client or active session is available, store in Supabase Storage
      if (uploadedAvatarDataUrl) {
        const match = uploadedAvatarDataUrl.match(
          /^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/
        );
        if (match) {
          const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
          const mime = `image/${ext === 'jpg' ? 'jpeg' : ext}`;
          const buffer = Buffer.from(match[2], 'base64');
          if (buffer.length <= MAX_AVATAR_BYTES) {
            const storageClient =
              createSupabaseAdminClient() || (data.session ? supabase : null);
            if (storageClient) {
              const objectPath = `${data.user.id}/avatar-${Date.now()}.${ext}`;
              const { error: uploadErr } = await storageClient.storage
                .from('avatars')
                .upload(objectPath, buffer, {
                  contentType: mime,
                  upsert: true,
                });
              if (!uploadErr) {
                const {
                  data: { publicUrl },
                } = storageClient.storage.from('avatars').getPublicUrl(objectPath);
                finalAvatarUrl = publicUrl;
                finalAvatarType = 'uploaded';
                await storageClient
                  .from('profiles')
                  .update({
                    avatar_url: finalAvatarUrl,
                    avatar_type: 'uploaded',
                    city_id: city_id || null,
                  })
                  .eq('id', data.user.id);
              }
            }
          }
        }
      } else if (city_id) {
        const admin = createSupabaseAdminClient();
        if (admin) {
          await admin
            .from('profiles')
            .update({ city_id })
            .eq('id', data.user.id);
        }
      }

      if (role === 'business_owner' && body.business_name?.trim()) {
        const bizClient =
          createSupabaseAdminClient() || (data.session ? supabase : null);
        if (bizClient) {
          const { data: defaultCity } = await bizClient
            .from('cities')
            .select('id, name, latitude, longitude')
            .eq(city_id ? 'id' : 'is_active', city_id || true)
            .limit(1)
            .maybeSingle();

          if (defaultCity) {
            const bizName = String(body.business_name).trim();
            const slug = `${slugify(bizName)}-${data.user.id.slice(0, 6)}`;
            const { data: biz } = await bizClient
              .from('businesses')
              .insert({
                owner_id: data.user.id,
                name: bizName,
                slug,
                description: `${bizName} — Registered local partner on LocalHub.`,
                category_id: body.business_category_id || null,
                city_id: defaultCity.id,
                locality_id: body.business_locality_id || null,
                address_line:
                  body.business_address?.trim() || `${defaultCity.name}, Gujarat`,
                latitude: defaultCity.latitude,
                longitude: defaultCity.longitude,
                phone: phone || null,
                email,
                logo_url: '/banners/dining.svg',
                cover_url: '/banners/dining.svg',
                verification_status: 'pending',
                is_demo: false,
              })
              .select('id')
              .maybeSingle();

            if (biz) {
              await bizClient.from('business_members').insert({
                business_id: biz.id,
                user_id: data.user.id,
                member_role: 'owner',
              });
            }
          }
        }
      }

      return NextResponse.json({
        user: {
          id: data.user.id,
          full_name,
          email,
          role,
          avatar_preference,
          avatar_type: finalAvatarType,
          avatar_url: finalAvatarUrl,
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
          if (canUseLocalDiskStorage()) {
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
          } else {
            // Read-only serverless sandbox fallback (in-memory only, never writes /var/task)
            const updated = updateLocalUserAvatar(finalUser.id, {
              avatar_type: 'uploaded',
              avatar_preference,
              avatar_url: uploadedAvatarDataUrl,
            });
            if (updated.user) finalUser = updated.user;
          }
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
