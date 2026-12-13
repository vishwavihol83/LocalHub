import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/auth-server';
import { isSupabaseConfigured } from '@/lib/env';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { sbUpdateUserRole } from '@/lib/supabase-db';
import { slugify } from '@/lib/lifecycle';
import { appendAuditLog, getDb, saveDb, stripPassword } from '@/lib/store';
import type { UserRole } from '@/lib/types';

export async function POST(request: Request) {
  const auth = await requireRole(['admin', 'super_admin']);
  if ('error' in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const action = String(body.action || '');

    if (isSupabaseConfigured()) {
      const client =
        createSupabaseAdminClient() || (await createSupabaseServerClient());

      if (action === 'toggle_user_active') {
        const { data: target } = await client
          .from('profiles')
          .select('*')
          .eq('id', body.user_id)
          .maybeSingle();
        if (!target) {
          return NextResponse.json({ error: 'User not found.' }, { status: 404 });
        }
        if (target.id === auth.user.id) {
          return NextResponse.json(
            { error: 'You cannot deactivate your own account.' },
            { status: 400 }
          );
        }
        if (target.role === 'super_admin' && auth.user.role !== 'super_admin') {
          return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }
        const { data: updated, error } = await client
          .from('profiles')
          .update({ is_active: !target.is_active })
          .eq('id', target.id)
          .select('*')
          .single();
        if (error) return NextResponse.json({ error: error.message }, { status: 400 });

        await client.from('audit_logs').insert({
          actor_id: auth.user.id,
          actor_email: auth.user.email,
          actor_role: auth.user.role,
          action: 'USER_STATUS_TOGGLED',
          resource_type: 'profile',
          resource_id: target.id,
          metadata: { is_active: updated.is_active },
        });
        return NextResponse.json({ user: updated });
      }

      if (auth.user.role !== 'super_admin') {
        return NextResponse.json(
          { error: 'Super Admin privileges required.' },
          { status: 403 }
        );
      }

      if (action === 'update_user_role') {
        const newRole = body.role as UserRole;
        if (!['customer', 'business_owner', 'admin', 'super_admin'].includes(newRole)) {
          return NextResponse.json({ error: 'Invalid role.' }, { status: 400 });
        }
        const res = await sbUpdateUserRole(auth.user, String(body.user_id), newRole);
        if (res.error) return NextResponse.json({ error: res.error }, { status: 400 });
        return NextResponse.json({ user: res.user });
      }

      if (action === 'update_role_permissions') {
        const { data: roleRec, error } = await client
          .from('admin_roles')
          .update({ permissions: body.permissions })
          .eq('id', body.role_id)
          .select('*')
          .single();
        if (error) return NextResponse.json({ error: error.message }, { status: 400 });
        return NextResponse.json({ role: roleRec });
      }

      if (action === 'toggle_city') {
        const { data: city } = await client
          .from('cities')
          .select('*')
          .eq('id', body.city_id)
          .maybeSingle();
        if (!city) return NextResponse.json({ error: 'City not found.' }, { status: 404 });
        const { data: updated, error } = await client
          .from('cities')
          .update({ is_active: !city.is_active })
          .eq('id', city.id)
          .select('*')
          .single();
        if (error) return NextResponse.json({ error: error.message }, { status: 400 });
        await client.from('audit_logs').insert({
          actor_id: auth.user.id,
          actor_email: auth.user.email,
          actor_role: auth.user.role,
          action: updated.is_active ? 'CITY_ACTIVATED' : 'CITY_DEACTIVATED',
          resource_type: 'city',
          resource_id: city.id,
          metadata: { city: city.name },
        });
        return NextResponse.json({ city: updated });
      }

      if (action === 'add_city') {
        const name = String(body.name || '').trim();
        const state = String(body.state || '').trim();
        const lat = Number(body.latitude);
        const lng = Number(body.longitude);
        if (!name || !state || Number.isNaN(lat) || Number.isNaN(lng)) {
          return NextResponse.json(
            { error: 'City name, state, latitude, and longitude are required.' },
            { status: 400 }
          );
        }
        const { count } = await client
          .from('cities')
          .select('*', { count: 'exact', head: true });
        const { data: city, error } = await client
          .from('cities')
          .insert({
            name,
            slug: slugify(name),
            state,
            country: 'India',
            latitude: lat,
            longitude: lng,
            default_radius_km: 15,
            is_active: true,
            is_featured: false,
            display_order: (count || 0) + 1,
          })
          .select('*')
          .single();
        if (error) return NextResponse.json({ error: error.message }, { status: 400 });
        await client.from('audit_logs').insert({
          actor_id: auth.user.id,
          actor_email: auth.user.email,
          actor_role: auth.user.role,
          action: 'CITY_CREATED',
          resource_type: 'city',
          resource_id: city.id,
          metadata: { name, state },
        });
        return NextResponse.json({ city }, { status: 201 });
      }

      if (action === 'add_locality') {
        const city_id = String(body.city_id || '');
        const name = String(body.name || '').trim();
        const lat = Number(body.latitude);
        const lng = Number(body.longitude);
        if (!city_id || !name || Number.isNaN(lat) || Number.isNaN(lng)) {
          return NextResponse.json(
            { error: 'City, locality name, latitude, and longitude are required.' },
            { status: 400 }
          );
        }
        const { data: locality, error } = await client
          .from('localities')
          .insert({
            city_id,
            name,
            slug: slugify(name),
            pincode: body.pincode ? String(body.pincode).trim() : null,
            latitude: lat,
            longitude: lng,
            is_popular: Boolean(body.is_popular),
            is_active: true,
          })
          .select('*')
          .single();
        if (error) return NextResponse.json({ error: error.message }, { status: 400 });
        await client.from('audit_logs').insert({
          actor_id: auth.user.id,
          actor_email: auth.user.email,
          actor_role: auth.user.role,
          action: 'LOCALITY_CREATED',
          resource_type: 'locality',
          resource_id: locality.id,
          metadata: { name },
        });
        return NextResponse.json({ locality }, { status: 201 });
      }

      if (action === 'update_setting') {
        const key = String(body.key || '').trim();
        const { data: setting, error } = await client
          .from('platform_settings')
          .update({ value: body.value, updated_by: auth.user.id })
          .eq('key', key)
          .select('*')
          .single();
        if (error) return NextResponse.json({ error: error.message }, { status: 400 });
        await client.from('audit_logs').insert({
          actor_id: auth.user.id,
          actor_email: auth.user.email,
          actor_role: auth.user.role,
          action: 'PLATFORM_SETTING_UPDATED',
          resource_type: 'platform_settings',
          resource_id: key,
          metadata: { value: body.value },
        });
        return NextResponse.json({ setting });
      }

      return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
    }

    const db = getDb();
    const now = new Date().toISOString();

    if (action === 'toggle_user_active') {
      const target = db.users.find((u) => u.id === body.user_id);
      if (!target) {
        return NextResponse.json({ error: 'User not found.' }, { status: 404 });
      }
      if (target.id === auth.user.id) {
        return NextResponse.json(
          { error: 'You cannot deactivate your own account.' },
          { status: 400 }
        );
      }
      if (target.role === 'super_admin' && auth.user.role !== 'super_admin') {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
      target.is_active = !target.is_active;
      target.updated_at = now;
      appendAuditLog(db, auth.user, 'USER_STATUS_TOGGLED', 'profile', target.id, {
        is_active: target.is_active,
      });
      saveDb(db);
      return NextResponse.json({ user: stripPassword(target) });
    }

    if (auth.user.role !== 'super_admin') {
      return NextResponse.json(
        { error: 'Super Admin privileges required.' },
        { status: 403 }
      );
    }

    if (action === 'update_user_role') {
      const target = db.users.find((u) => u.id === body.user_id);
      const newRole = body.role as UserRole;
      if (
        !target ||
        !['customer', 'business_owner', 'admin', 'super_admin'].includes(newRole)
      ) {
        return NextResponse.json({ error: 'Invalid user or role.' }, { status: 400 });
      }
      const prevRole = target.role;
      target.role = newRole;
      target.updated_at = now;
      appendAuditLog(db, auth.user, 'USER_ROLE_CHANGED', 'profile', target.id, {
        previous_role: prevRole,
        new_role: newRole,
      });
      saveDb(db);
      return NextResponse.json({ user: stripPassword(target) });
    }

    if (action === 'update_role_permissions') {
      const roleRec = db.admin_roles.find((r) => r.id === body.role_id);
      if (!roleRec || !Array.isArray(body.permissions)) {
        return NextResponse.json({ error: 'Invalid role payload.' }, { status: 400 });
      }
      roleRec.permissions = body.permissions.map(String);
      roleRec.updated_at = now;
      appendAuditLog(db, auth.user, 'ROLE_PERMISSIONS_UPDATED', 'admin_role', roleRec.id, {
        slug: roleRec.slug,
        permissions: roleRec.permissions,
      });
      saveDb(db);
      return NextResponse.json({ role: roleRec });
    }

    if (action === 'toggle_city') {
      const city = db.cities.find((c) => c.id === body.city_id);
      if (!city) {
        return NextResponse.json({ error: 'City not found.' }, { status: 404 });
      }
      city.is_active = !city.is_active;
      city.updated_at = now;
      appendAuditLog(db, auth.user, city.is_active ? 'CITY_ACTIVATED' : 'CITY_DEACTIVATED', 'city', city.id, {
        city: city.name,
      });
      saveDb(db);
      return NextResponse.json({ city });
    }

    if (action === 'add_city') {
      const name = String(body.name || '').trim();
      const state = String(body.state || '').trim();
      const lat = Number(body.latitude);
      const lng = Number(body.longitude);
      if (!name || !state || Number.isNaN(lat) || Number.isNaN(lng)) {
        return NextResponse.json(
          { error: 'City name, state, latitude, and longitude are required.' },
          { status: 400 }
        );
      }
      const city = {
        id: crypto.randomUUID(),
        name,
        slug: slugify(name),
        state,
        country: 'India',
        latitude: lat,
        longitude: lng,
        default_radius_km: 15 as const,
        is_active: true,
        is_featured: false,
        display_order: db.cities.length + 1,
        created_at: now,
        updated_at: now,
      };
      db.cities.push(city);
      appendAuditLog(db, auth.user, 'CITY_CREATED', 'city', city.id, {
        name: city.name,
        state: city.state,
      });
      saveDb(db);
      return NextResponse.json({ city }, { status: 201 });
    }

    if (action === 'add_locality') {
      const city_id = String(body.city_id || '');
      const name = String(body.name || '').trim();
      const lat = Number(body.latitude);
      const lng = Number(body.longitude);
      if (!city_id || !name || Number.isNaN(lat) || Number.isNaN(lng)) {
        return NextResponse.json(
          { error: 'City, locality name, latitude, and longitude are required.' },
          { status: 400 }
        );
      }
      const locality = {
        id: crypto.randomUUID(),
        city_id,
        name,
        slug: slugify(name),
        pincode: body.pincode ? String(body.pincode).trim() : null,
        latitude: lat,
        longitude: lng,
        is_popular: Boolean(body.is_popular),
        is_active: true,
        created_at: now,
      };
      db.localities.push(locality);
      appendAuditLog(db, auth.user, 'LOCALITY_CREATED', 'locality', locality.id, {
        name: locality.name,
      });
      saveDb(db);
      return NextResponse.json({ locality }, { status: 201 });
    }

    if (action === 'update_setting') {
      const key = String(body.key || '').trim();
      const setting = db.platform_settings.find((s) => s.key === key);
      if (!setting) {
        return NextResponse.json({ error: 'Setting not found.' }, { status: 404 });
      }
      setting.value = body.value;
      setting.updated_by = auth.user.id;
      setting.updated_at = now;
      appendAuditLog(db, auth.user, 'PLATFORM_SETTING_UPDATED', 'platform_settings', key, {
        value: body.value,
      });
      saveDb(db);
      return NextResponse.json({ setting });
    }

    return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
  } catch {
    return NextResponse.json({ error: 'Invalid governance request.' }, { status: 400 });
  }
}
