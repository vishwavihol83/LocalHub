import { NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/env';
import { getDb, queryPublicLiveOffers } from '@/lib/store';

export async function GET() {
  const db = getDb();
  const liveOffers = queryPublicLiveOffers();
  return NextResponse.json({
    ok: true,
    mode: isSupabaseConfigured() ? 'supabase' : 'local_demo_sandbox',
    activeCities: db.cities.filter((c) => c.is_active).length,
    liveOffersCount: liveOffers.length,
  });
}
