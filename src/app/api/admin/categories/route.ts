import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/auth-server';
import { isSupabaseConfigured } from '@/lib/env';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { slugify } from '@/lib/lifecycle';
import { appendAuditLog, getDb, saveDb } from '@/lib/store';

export async function POST(request: Request) {
  const auth = await requireRole(['admin', 'super_admin']);
  if ('error' in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const name = String(body.name || '').trim();
    if (name.length < 2) {
      return NextResponse.json(
        { error: 'Category name is required.' },
        { status: 400 }
      );
    }

    if (isSupabaseConfigured()) {
      const client =
        createSupabaseAdminClient() || (await createSupabaseServerClient());
      const { count } = await client
        .from('categories')
        .select('*', { count: 'exact', head: true });
      const { data: cat, error } = await client
        .from('categories')
        .insert({
          name,
          slug: slugify(name),
          icon: String(body.icon || 'tag'),
          description: body.description ? String(body.description).trim() : null,
          color: String(body.color || '#2457D6'),
          display_order: (count || 0) + 1,
          is_active: true,
        })
        .select('*')
        .single();

      if (error || !cat) {
        return NextResponse.json(
          { error: error?.message || 'Category already exists.' },
          { status: 400 }
        );
      }

      await client.from('audit_logs').insert({
        actor_id: auth.user.id,
        actor_email: auth.user.email,
        actor_role: auth.user.role,
        action: 'CATEGORY_CREATED',
        resource_type: 'category',
        resource_id: cat.id,
        metadata: { name: cat.name },
      });

      return NextResponse.json({ category: cat }, { status: 201 });
    }

    const db = getDb();
    const now = new Date().toISOString();
    const cat = {
      id: crypto.randomUUID(),
      name,
      slug: slugify(name),
      icon: String(body.icon || 'tag'),
      description: body.description ? String(body.description).trim() : null,
      color: String(body.color || '#2457D6'),
      display_order: db.categories.length + 1,
      is_active: true,
      created_at: now,
      updated_at: now,
    };

    if (db.categories.some((c) => c.slug === cat.slug)) {
      return NextResponse.json(
        { error: 'Category already exists.' },
        { status: 400 }
      );
    }

    db.categories.push(cat);
    appendAuditLog(db, auth.user, 'CATEGORY_CREATED', 'category', cat.id, {
      name: cat.name,
    });
    saveDb(db);
    return NextResponse.json({ category: cat }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }
}

export async function PATCH(request: Request) {
  const auth = await requireRole(['admin', 'super_admin']);
  if ('error' in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();

    if (isSupabaseConfigured()) {
      const client =
        createSupabaseAdminClient() || (await createSupabaseServerClient());
      const patch: Record<string, unknown> = {};
      if (typeof body.is_active === 'boolean') patch.is_active = body.is_active;
      if (typeof body.name === 'string' && body.name.trim())
        patch.name = body.name.trim();
      if (typeof body.description === 'string')
        patch.description = body.description.trim();

      const { data: cat, error } = await client
        .from('categories')
        .update(patch)
        .eq('id', body.id)
        .select('*')
        .single();
      if (error || !cat) {
        return NextResponse.json(
          { error: error?.message || 'Category not found.' },
          { status: 404 }
        );
      }
      await client.from('audit_logs').insert({
        actor_id: auth.user.id,
        actor_email: auth.user.email,
        actor_role: auth.user.role,
        action: 'CATEGORY_UPDATED',
        resource_type: 'category',
        resource_id: cat.id,
        metadata: { name: cat.name, is_active: cat.is_active },
      });
      return NextResponse.json({ category: cat });
    }

    const db = getDb();
    const cat = db.categories.find((c) => c.id === body.id);
    if (!cat) {
      return NextResponse.json({ error: 'Category not found.' }, { status: 404 });
    }
    if (typeof body.is_active === 'boolean') cat.is_active = body.is_active;
    if (typeof body.name === 'string' && body.name.trim()) cat.name = body.name.trim();
    if (typeof body.description === 'string') cat.description = body.description.trim();
    cat.updated_at = new Date().toISOString();
    appendAuditLog(db, auth.user, 'CATEGORY_UPDATED', 'category', cat.id, {
      name: cat.name,
      is_active: cat.is_active,
    });
    saveDb(db);
    return NextResponse.json({ category: cat });
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }
}
