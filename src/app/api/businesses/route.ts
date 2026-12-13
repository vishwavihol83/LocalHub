import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/auth-server';
import { isSupabaseConfigured } from '@/lib/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { fetchPublicBusinesses } from '@/lib/data-service';
import { slugify } from '@/lib/lifecycle';
import { getDb, saveDb } from '@/lib/store';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const businesses = await fetchPublicBusinesses({
    citySlug: searchParams.get('city') || undefined,
    categorySlug: searchParams.get('category') || undefined,
    search: searchParams.get('q') || undefined,
    fromLat: searchParams.get('lat') ? Number(searchParams.get('lat')) : null,
    fromLng: searchParams.get('lng') ? Number(searchParams.get('lng')) : null,
  });
  return NextResponse.json({ businesses });
}

export async function POST(request: Request) {
  const auth = await requireRole(['business_owner', 'admin', 'super_admin']);
  if ('error' in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const name = String(body.name || '').trim();
    const description = String(body.description || '').trim();
    const address_line = String(body.address_line || '').trim();
    const city_id = String(body.city_id || '');
    const locality_id = body.locality_id ? String(body.locality_id) : null;
    const category_id = body.category_id ? String(body.category_id) : null;

    if (name.length < 3 || description.length < 10 || address_line.length < 5) {
      return NextResponse.json(
        { error: 'Please complete business name, description, and address.' },
        { status: 400 }
      );
    }

    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { data: city } = await supabase
        .from('cities')
        .select('id, latitude, longitude')
        .eq('id', city_id)
        .maybeSingle();

      if (!city) {
        return NextResponse.json({ error: 'Invalid city selected.' }, { status: 400 });
      }

      const locality = locality_id
        ? (
            await supabase
              .from('localities')
              .select('id, latitude, longitude')
              .eq('id', locality_id)
              .maybeSingle()
          ).data
        : null;

      if (body.id) {
        const { data: updated, error } = await supabase
          .from('businesses')
          .update({
            name,
            description,
            address_line,
            city_id: city.id,
            locality_id: locality?.id || null,
            category_id,
            phone: body.phone ? String(body.phone).trim() : null,
            email: body.email ? String(body.email).trim() : null,
            website: body.website ? String(body.website).trim() : null,
            latitude: locality?.latitude ?? city.latitude,
            longitude: locality?.longitude ?? city.longitude,
          })
          .eq('id', body.id)
          .select('*')
          .single();

        if (error) {
          return NextResponse.json({ error: error.message }, { status: 400 });
        }
        return NextResponse.json({ business: updated });
      }

      const slug = `${slugify(name)}-${Math.random().toString(36).slice(2, 8)}`;
      const { data: inserted, error } = await supabase
        .from('businesses')
        .insert({
          owner_id: auth.user.id,
          name,
          slug,
          description,
          category_id,
          city_id: city.id,
          locality_id: locality?.id || null,
          address_line,
          latitude: locality?.latitude ?? city.latitude,
          longitude: locality?.longitude ?? city.longitude,
          phone: body.phone ? String(body.phone).trim() : null,
          email: body.email ? String(body.email).trim() : auth.user.email,
          website: body.website ? String(body.website).trim() : null,
          logo_url: '/banners/dining.svg',
          cover_url: '/banners/dining.svg',
          verification_status: 'pending',
          is_featured: false,
          is_demo: false,
        })
        .select('*')
        .single();

      if (error || !inserted) {
        return NextResponse.json(
          { error: error?.message || 'Unable to create business.' },
          { status: 400 }
        );
      }

      await supabase.from('business_members').insert({
        business_id: inserted.id,
        user_id: auth.user.id,
        member_role: 'owner',
      });

      return NextResponse.json({ business: inserted }, { status: 201 });
    }

    const db = getDb();
    const city = db.cities.find((c) => c.id === city_id);
    if (!city) {
      return NextResponse.json({ error: 'Invalid city selected.' }, { status: 400 });
    }

    const locality = locality_id
      ? db.localities.find((l) => l.id === locality_id)
      : null;

    const now = new Date().toISOString();

    if (body.id) {
      const existing = db.businesses.find((b) => b.id === body.id);
      if (!existing) {
        return NextResponse.json({ error: 'Business not found.' }, { status: 404 });
      }
      if (
        existing.owner_id !== auth.user.id &&
        auth.user.role !== 'admin' &&
        auth.user.role !== 'super_admin'
      ) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
      existing.name = name;
      existing.description = description;
      existing.address_line = address_line;
      existing.city_id = city.id;
      existing.locality_id = locality?.id || null;
      existing.category_id = category_id;
      existing.phone = body.phone ? String(body.phone).trim() : null;
      existing.email = body.email ? String(body.email).trim() : null;
      existing.website = body.website ? String(body.website).trim() : null;
      existing.latitude = locality?.latitude ?? city.latitude;
      existing.longitude = locality?.longitude ?? city.longitude;
      existing.updated_at = now;
      saveDb(db);
      return NextResponse.json({ business: existing });
    }

    const id = crypto.randomUUID();
    const biz = {
      id,
      owner_id: auth.user.id,
      name,
      slug: `${slugify(name)}-${id.slice(0, 6)}`,
      description,
      category_id,
      city_id: city.id,
      locality_id: locality?.id || null,
      address_line,
      latitude: locality?.latitude ?? city.latitude,
      longitude: locality?.longitude ?? city.longitude,
      phone: body.phone ? String(body.phone).trim() : null,
      email: body.email ? String(body.email).trim() : auth.user.email,
      website: body.website ? String(body.website).trim() : null,
      logo_url: '/banners/dining.svg',
      cover_url: '/banners/dining.svg',
      verification_status: 'pending' as const,
      rejection_reason: null,
      is_featured: false,
      is_demo: false,
      created_at: now,
      updated_at: now,
    };

    db.businesses.unshift(biz);
    db.business_members.push({
      id: crypto.randomUUID(),
      business_id: id,
      user_id: auth.user.id,
      member_role: 'owner',
      created_at: now,
    });
    saveDb(db);
    return NextResponse.json({ business: biz }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Invalid business data.' }, { status: 400 });
  }
}
