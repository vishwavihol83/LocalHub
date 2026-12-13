import { NextResponse } from 'next/server';
import { getLocationsData } from '@/lib/data-service';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const includeInactive = searchParams.get('all') === '1';
  const data = await getLocationsData(includeInactive);
  return NextResponse.json(data);
}
