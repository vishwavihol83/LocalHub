import { NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth-server';
import { isSupabaseConfigured } from '@/lib/env';
import { sbListFavourites, sbToggleFavourite } from '@/lib/supabase-db';
import { listUserFavourites, toggleUserFavourite } from '@/lib/store';

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }
  const favourites = isSupabaseConfigured()
    ? await sbListFavourites(user.id)
    : listUserFavourites(user.id);
  return NextResponse.json({ favourites });
}

export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json(
      { error: 'Please sign in to save favourites.' },
      { status: 401 }
    );
  }
  try {
    const body = await request.json();
    const offerId = String(body.offer_id || '');
    if (!offerId) {
      return NextResponse.json({ error: 'offer_id is required.' }, { status: 400 });
    }
    const result = isSupabaseConfigured()
      ? await sbToggleFavourite(user.id, offerId)
      : toggleUserFavourite(user.id, offerId);
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }
}
