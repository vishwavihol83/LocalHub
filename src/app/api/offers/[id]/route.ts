import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth-server';
import { isSupabaseConfigured } from '@/lib/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { fetchPublicOfferDetail, trackOfferView } from '@/lib/data-service';
import {
  formatDiscountLabel,
  slugify,
  validateOfferSubmission,
} from '@/lib/lifecycle';
import { getDb, saveDb } from '@/lib/store';
import type { Offer } from '@/lib/types';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const user = await getAuthenticatedUser();
  const { searchParams } = new URL(request.url);
  const fromLat = searchParams.get('lat')
    ? Number(searchParams.get('lat'))
    : null;
  const fromLng = searchParams.get('lng')
    ? Number(searchParams.get('lng'))
    : null;

  const isPrivileged =
    user?.role === 'admin' ||
    user?.role === 'super_admin' ||
    user?.role === 'business_owner';

  const offer = await fetchPublicOfferDetail(id, {
    fromLat,
    fromLng,
    userId: user?.id || null,
    includeInternal: isPrivileged,
  });

  if (!offer) {
    return NextResponse.json({ error: 'Offer not found.' }, { status: 404 });
  }

  if (
    offer.lifecycle_status !== 'ACTIVE' &&
    offer.lifecycle_status !== 'UPCOMING' &&
    offer.lifecycle_status !== 'EXPIRED'
  ) {
    if (
      !user ||
      (user.role !== 'admin' &&
        user.role !== 'super_admin' &&
        offer.created_by !== user.id &&
        offer.business.owner_id !== user.id)
    ) {
      return NextResponse.json({ error: 'Offer not found.' }, { status: 404 });
    }
  }

  await trackOfferView(offer.id, user?.id || null);

  return NextResponse.json({ offer });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;

  if (isSupabaseConfigured()) {
    try {
      const supabase = await createSupabaseServerClient();
      const { data: existing } = await supabase
        .from('offers')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (!existing) {
        return NextResponse.json({ error: 'Offer not found.' }, { status: 404 });
      }
      const offer = existing as Offer;
      const body = await request.json();
      const merged = {
        title: body.title ?? offer.title,
        description: body.description ?? offer.description,
        category_id: body.category_id ?? offer.category_id,
        discount_type: body.discount_type ?? offer.discount_type,
        discount_value: body.discount_value ?? offer.discount_value,
        original_price:
          body.original_price !== undefined
            ? body.original_price
            : offer.original_price,
        offer_price:
          body.offer_price !== undefined ? body.offer_price : offer.offer_price,
        start_date: body.start_date ?? offer.start_date,
        end_date: body.end_date ?? offer.end_date,
        terms: body.terms ?? offer.terms,
        redemption_instructions:
          body.redemption_instructions ?? offer.redemption_instructions,
      };

      const validationError = validateOfferSubmission(merged);
      if (validationError) {
        return NextResponse.json({ error: validationError }, { status: 400 });
      }

      const nextStatus = body.save_as_draft ? 'DRAFT' : 'PENDING';
      const { data: updated, error } = await supabase
        .from('offers')
        .update({
          title: String(merged.title).trim(),
          slug: `${slugify(String(merged.title))}-${offer.id.slice(0, 6)}`,
          description: String(merged.description).trim(),
          category_id: String(merged.category_id),
          discount_type: merged.discount_type,
          discount_value: Number(merged.discount_value || 0),
          discount_label: formatDiscountLabel(
            merged.discount_type,
            Number(merged.discount_value || 0)
          ),
          original_price:
            merged.original_price !== null && merged.original_price !== ''
              ? Number(merged.original_price)
              : null,
          offer_price:
            merged.offer_price !== null && merged.offer_price !== ''
              ? Number(merged.offer_price)
              : null,
          start_date: new Date(merged.start_date).toISOString(),
          end_date: new Date(merged.end_date).toISOString(),
          terms: String(merged.terms).trim(),
          redemption_instructions: String(merged.redemption_instructions).trim(),
          workflow_status: nextStatus,
          rejection_reason: null,
          approved_by: null,
          approved_at: null,
        })
        .eq('id', offer.id)
        .select('*')
        .single();

      if (error || !updated) {
        return NextResponse.json(
          { error: error?.message || 'Unable to update offer.' },
          { status: 400 }
        );
      }

      await supabase.from('approval_history').insert({
        entity_type: 'offer',
        entity_id: offer.id,
        action: 'reopened',
        previous_status: offer.workflow_status,
        new_status: nextStatus,
        reason: 'Updated and resubmitted by business owner',
        actor_id: user.id,
      });

      return NextResponse.json({ offer: updated });
    } catch {
      return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
    }
  }

  const db = getDb();
  const offer = db.offers.find((o) => o.id === id);
  if (!offer) {
    return NextResponse.json({ error: 'Offer not found.' }, { status: 404 });
  }

  const biz = db.businesses.find((b) => b.id === offer.business_id);
  const isOwner = offer.created_by === user.id || biz?.owner_id === user.id;
  if (!isOwner && user.role !== 'admin' && user.role !== 'super_admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const merged = {
      title: body.title ?? offer.title,
      description: body.description ?? offer.description,
      category_id: body.category_id ?? offer.category_id,
      discount_type: body.discount_type ?? offer.discount_type,
      discount_value: body.discount_value ?? offer.discount_value,
      original_price:
        body.original_price !== undefined
          ? body.original_price
          : offer.original_price,
      offer_price:
        body.offer_price !== undefined ? body.offer_price : offer.offer_price,
      start_date: body.start_date ?? offer.start_date,
      end_date: body.end_date ?? offer.end_date,
      terms: body.terms ?? offer.terms,
      redemption_instructions:
        body.redemption_instructions ?? offer.redemption_instructions,
    };

    const validationError = validateOfferSubmission(merged);
    if (validationError) {
      return NextResponse.json({ error: validationError }, { status: 400 });
    }

    const prevStatus = offer.workflow_status;
    offer.title = String(merged.title).trim();
    offer.slug = `${slugify(offer.title)}-${offer.id.slice(0, 6)}`;
    offer.description = String(merged.description).trim();
    offer.category_id = String(merged.category_id);
    offer.discount_type = merged.discount_type;
    offer.discount_value = Number(merged.discount_value || 0);
    offer.discount_label = formatDiscountLabel(
      offer.discount_type,
      offer.discount_value
    );
    offer.original_price =
      merged.original_price !== null && merged.original_price !== ''
        ? Number(merged.original_price)
        : null;
    offer.offer_price =
      merged.offer_price !== null && merged.offer_price !== ''
        ? Number(merged.offer_price)
        : null;
    offer.start_date = new Date(merged.start_date).toISOString();
    offer.end_date = new Date(merged.end_date).toISOString();
    offer.terms = String(merged.terms).trim();
    offer.redemption_instructions = String(
      merged.redemption_instructions
    ).trim();

    offer.workflow_status = body.save_as_draft ? 'DRAFT' : 'PENDING';
    offer.rejection_reason = null;
    offer.approved_by = null;
    offer.approved_at = null;
    offer.updated_at = new Date().toISOString();

    db.approval_history.unshift({
      id: crypto.randomUUID(),
      entity_type: 'offer',
      entity_id: offer.id,
      action: 'reopened',
      previous_status: prevStatus,
      new_status: offer.workflow_status,
      reason: 'Updated and resubmitted by business owner',
      actor_id: user.id,
      actor_name: user.full_name,
      created_at: offer.updated_at,
    });

    saveDb(db);
    return NextResponse.json({ offer });
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }
}
