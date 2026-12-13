import { NextResponse } from 'next/server';
import { getDb } from '@/lib/store';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const includeInactive = searchParams.get('all') === '1';
  const db = getDb();

  const cities = db.cities
    .filter((c) => includeInactive || c.is_active)
    .sort((a, b) => a.display_order - b.display_order);

  const localities = db.localities.filter(
    (l) => includeInactive || l.is_active
  );

  const categories = db.categories
    .filter((c) => includeInactive || c.is_active)
    .sort((a, b) => a.display_order - b.display_order);

  return NextResponse.json({ cities, localities, categories });
}
