import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth-server';
import { isSupabaseConfigured } from '@/lib/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import {
  ALLOWED_AVATAR_MIME_TYPES,
  getDefaultAvatarUrl,
  isValidAvatarPreference,
  MAX_AVATAR_BYTES,
} from '@/lib/avatars';
import {
  canUseLocalDiskStorage,
  updateLocalUserAvatar,
  UPLOADS_DIR,
} from '@/lib/store';

export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const contentType = request.headers.get('content-type') || '';

  // Case A: Multipart form upload (personal cropped photo)
  if (contentType.includes('multipart/form-data')) {
    try {
      const formData = await request.formData();
      const file = formData.get('file');
      if (!(file instanceof File)) {
        return NextResponse.json(
          { error: 'Please provide an image file.' },
          { status: 400 }
        );
      }

      if (
        !ALLOWED_AVATAR_MIME_TYPES.includes(
          file.type as (typeof ALLOWED_AVATAR_MIME_TYPES)[number]
        )
      ) {
        return NextResponse.json(
          { error: 'Unsupported format. Please upload JPG, JPEG, PNG, or WEBP.' },
          { status: 400 }
        );
      }

      if (file.size > MAX_AVATAR_BYTES) {
        return NextResponse.json(
          { error: 'Profile image must be 2 MB or smaller.' },
          { status: 400 }
        );
      }

      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      const ext =
        file.type === 'image/png'
          ? 'png'
          : file.type === 'image/webp'
          ? 'webp'
          : 'jpg';
      const filename = `avatar-${Date.now()}-${crypto
        .randomUUID()
        .slice(0, 6)}.${ext}`;

      if (isSupabaseConfigured()) {
        const supabase = await createSupabaseServerClient();
        const objectPath = `${user.id}/${filename}`;
        const { error: uploadError } = await supabase.storage
          .from('avatars')
          .upload(objectPath, buffer, {
            contentType: file.type,
            upsert: true,
          });
        if (uploadError) {
          return NextResponse.json(
            { error: uploadError.message },
            { status: 400 }
          );
        }
        const {
          data: { publicUrl },
        } = supabase.storage.from('avatars').getPublicUrl(objectPath);

        const { data: updatedProfile, error: updateErr } = await supabase
          .from('profiles')
          .update({
            avatar_type: 'uploaded',
            avatar_url: publicUrl,
          })
          .eq('id', user.id)
          .select('*')
          .single();

        if (updateErr) {
          return NextResponse.json(
            { error: updateErr.message },
            { status: 400 }
          );
        }
        return NextResponse.json({ user: updatedProfile });
      }

      if (!canUseLocalDiskStorage()) {
        // Serverless read-only fallback without Supabase Storage: keep validated data URL in memory only
        const dataUrl = `data:${file.type};base64,${buffer.toString('base64')}`;
        const result = updateLocalUserAvatar(user.id, {
          avatar_type: 'uploaded',
          avatar_url: dataUrl,
        });
        if (result.error || !result.user) {
          return NextResponse.json(
            { error: result.error || 'Failed to save avatar.' },
            { status: 400 }
          );
        }
        return NextResponse.json({ user: result.user });
      }

      const userUploadDir = path.join(UPLOADS_DIR, user.id);
      if (!fs.existsSync(userUploadDir)) {
        fs.mkdirSync(userUploadDir, { recursive: true });
      }
      fs.writeFileSync(path.join(userUploadDir, filename), buffer);
      const avatarUrl = `/api/uploads/${user.id}/${filename}`;
      const result = updateLocalUserAvatar(user.id, {
        avatar_type: 'uploaded',
        avatar_url: avatarUrl,
      });
      if (result.error || !result.user) {
        return NextResponse.json(
          { error: result.error || 'Failed to save avatar.' },
          { status: 400 }
        );
      }
      return NextResponse.json({ user: result.user });
    } catch {
      return NextResponse.json(
        { error: 'Unable to process uploaded image.' },
        { status: 400 }
      );
    }
  }

  // Case B: JSON request to select default avatar (female | male | neutral)
  try {
    const body = await request.json();
    const pref = String(body.avatar_preference || '');
    if (!isValidAvatarPreference(pref)) {
      return NextResponse.json(
        { error: 'Invalid avatar option. Choose female, male, or neutral.' },
        { status: 400 }
      );
    }

    const avatarUrl = getDefaultAvatarUrl(pref);

    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { data, error } = await supabase
        .from('profiles')
        .update({
          avatar_preference: pref,
          avatar_type: pref,
          avatar_url: avatarUrl,
        })
        .eq('id', user.id)
        .select('*')
        .single();
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      return NextResponse.json({ user: data });
    }

    const result = updateLocalUserAvatar(user.id, {
      avatar_preference: pref,
      avatar_type: pref,
      avatar_url: avatarUrl,
    });
    if (result.error || !result.user) {
      return NextResponse.json(
        { error: result.error || 'Failed to update avatar.' },
        { status: 400 }
      );
    }
    return NextResponse.json({ user: result.user });
  } catch {
    return NextResponse.json(
      { error: 'Invalid avatar request.' },
      { status: 400 }
    );
  }
}

export async function DELETE() {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const fallbackPref = isValidAvatarPreference(user.avatar_preference)
    ? user.avatar_preference
    : 'neutral';
  const fallbackUrl = getDefaultAvatarUrl(fallbackPref);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from('profiles')
      .update({
        avatar_type: fallbackPref,
        avatar_url: fallbackUrl,
      })
      .eq('id', user.id)
      .select('*')
      .single();
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ user: data });
  }

  const result = updateLocalUserAvatar(user.id, {
    avatar_type: fallbackPref,
    avatar_preference: fallbackPref,
    avatar_url: fallbackUrl,
  });
  return NextResponse.json({ user: result.user });
}
