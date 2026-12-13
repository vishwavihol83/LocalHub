import { NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/env';
import { fetchPublicLiveOffers, getLocationsData } from '@/lib/data-service';

export async function GET() {
  const [locData, liveOffers] = await Promise.all([
    getLocationsData(false),
    fetchPublicLiveOffers(),
  ]);
  return NextResponse.json({
    ok: true,
    mode: isSupabaseConfigured() ? 'supabase' : 'local_demo_sandbox',
    activeCities: locData.cities.length,
    liveOffersCount: liveOffers.length,
  });
}
