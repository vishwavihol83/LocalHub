-- LocalHub Row Level Security, Auth Profile Trigger, and Storage Policies

-- Helper functions
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.current_user_role() IN ('admin', 'super_admin'), FALSE);
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.current_user_role() = 'super_admin', FALSE);
$$;

-- Auto-create profile on Supabase Auth signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pref TEXT;
  v_avatar_url TEXT;
  v_role TEXT;
BEGIN
  v_pref := COALESCE(NEW.raw_user_meta_data->>'avatar_preference', 'neutral');
  IF v_pref NOT IN ('female', 'male', 'neutral') THEN
    v_pref := 'neutral';
  END IF;

  v_avatar_url := CASE v_pref
    WHEN 'female' THEN '/avatars/female.png'
    WHEN 'male' THEN '/avatars/male.png'
    ELSE '/avatars/neutral.png'
  END;

  v_role := COALESCE(NEW.raw_user_meta_data->>'role', 'customer');
  -- Prevent self-registration as admin or super_admin
  IF v_role NOT IN ('customer', 'business_owner') THEN
    v_role := 'customer';
  END IF;

  INSERT INTO public.profiles (
    id,
    full_name,
    email,
    phone,
    role,
    avatar_url,
    avatar_type,
    avatar_preference
  )
  VALUES (
    NEW.id,
    COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''), split_part(NEW.email, '@', 1)),
    NEW.email,
    NEW.raw_user_meta_data->>'phone',
    v_role,
    COALESCE(NULLIF(NEW.raw_user_meta_data->>'avatar_url', ''), v_avatar_url),
    COALESCE(NULLIF(NEW.raw_user_meta_data->>'avatar_type', ''), v_pref),
    v_pref
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Enable RLS on all tables
ALTER TABLE public.cities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.localities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offer_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favourites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recently_viewed ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.approval_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;

-- CITIES & LOCALITIES & CATEGORIES (Public read for active items, admin/super_admin manage)
CREATE POLICY "Public read active cities" ON public.cities FOR SELECT USING (is_active = TRUE OR public.is_admin());
CREATE POLICY "Super admin manage cities" ON public.cities FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

CREATE POLICY "Public read active localities" ON public.localities FOR SELECT USING (is_active = TRUE OR public.is_admin());
CREATE POLICY "Super admin manage localities" ON public.localities FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

CREATE POLICY "Public read active categories" ON public.categories FOR SELECT USING (is_active = TRUE OR public.is_admin());
CREATE POLICY "Admin manage categories" ON public.categories FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- PROFILES
CREATE POLICY "Users view own profile" ON public.profiles FOR SELECT USING (id = auth.uid() OR public.is_admin());
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (
    id = auth.uid()
    AND role = (SELECT role FROM public.profiles WHERE id = auth.uid())
  );
CREATE POLICY "Admin manage profiles" ON public.profiles FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- BUSINESSES
CREATE POLICY "Public read approved businesses" ON public.businesses
  FOR SELECT USING (verification_status = 'approved' OR owner_id = auth.uid() OR public.is_admin());

CREATE POLICY "Business owner create business" ON public.businesses
  FOR INSERT WITH CHECK (
    owner_id = auth.uid()
    AND verification_status = 'pending'
  );

CREATE POLICY "Business owner update own business" ON public.businesses
  FOR UPDATE USING (owner_id = auth.uid())
  WITH CHECK (
    owner_id = auth.uid()
    AND verification_status IN ('pending', 'approved')
  );

CREATE POLICY "Admin manage businesses" ON public.businesses
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- BUSINESS MEMBERS
CREATE POLICY "Members read own business memberships" ON public.business_members
  FOR SELECT USING (
    user_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = business_id AND b.owner_id = auth.uid())
    OR public.is_admin()
  );

-- OFFERS (Critical lifecycle & approval gate)
CREATE POLICY "Public read approved active or upcoming offers" ON public.offers
  FOR SELECT USING (
    (
      workflow_status = 'APPROVED'
      AND end_date >= NOW()
      AND EXISTS (
        SELECT 1 FROM public.businesses b
        WHERE b.id = business_id AND b.verification_status = 'approved'
      )
    )
    OR created_by = auth.uid()
    OR EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = business_id AND b.owner_id = auth.uid())
    OR public.is_admin()
  );

CREATE POLICY "Business owner submit offers as DRAFT or PENDING only" ON public.offers
  FOR INSERT WITH CHECK (
    created_by = auth.uid()
    AND workflow_status IN ('DRAFT', 'PENDING')
    AND is_featured = FALSE
    AND approved_by IS NULL
    AND EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = business_id AND b.owner_id = auth.uid())
  );

CREATE POLICY "Business owner update own non-approved offers" ON public.offers
  FOR UPDATE USING (
    created_by = auth.uid()
    AND EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = business_id AND b.owner_id = auth.uid())
  )
  WITH CHECK (
    workflow_status IN ('DRAFT', 'PENDING')
    AND is_featured = FALSE
  );

CREATE POLICY "Admin manage all offers" ON public.offers
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- OFFER IMAGES
CREATE POLICY "Public read offer images" ON public.offer_images FOR SELECT USING (TRUE);
CREATE POLICY "Owner or admin manage offer images" ON public.offer_images
  FOR ALL USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.offers o
      JOIN public.businesses b ON b.id = o.business_id
      WHERE o.id = offer_id AND b.owner_id = auth.uid()
    )
  );

-- FAVOURITES
CREATE POLICY "Users manage own favourites" ON public.favourites
  FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- RECENTLY VIEWED
CREATE POLICY "Users manage own recently viewed" ON public.recently_viewed
  FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- REPORTS
CREATE POLICY "Users create and view own reports" ON public.reports
  FOR SELECT USING (reporter_id = auth.uid() OR public.is_admin());
CREATE POLICY "Authenticated users submit reports" ON public.reports
  FOR INSERT WITH CHECK (reporter_id = auth.uid() AND status = 'open');
CREATE POLICY "Admin manage reports" ON public.reports
  FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());

-- NOTIFICATIONS
CREATE POLICY "Users read and update own notifications" ON public.notifications
  FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "Users mark own notifications read" ON public.notifications
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Admin create notifications" ON public.notifications
  FOR INSERT WITH CHECK (public.is_admin());

-- APPROVAL HISTORY
CREATE POLICY "Owners and admins view approval history" ON public.approval_history
  FOR SELECT USING (public.is_admin() OR actor_id = auth.uid());
CREATE POLICY "Authenticated insert approval history" ON public.approval_history
  FOR INSERT WITH CHECK (actor_id = auth.uid());

-- ADMIN ROLES, AUDIT LOGS, PLATFORM SETTINGS
CREATE POLICY "Admins read admin roles" ON public.admin_roles FOR SELECT USING (public.is_admin());
CREATE POLICY "Super admin manage admin roles" ON public.admin_roles FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

CREATE POLICY "Super admin read audit logs" ON public.audit_logs FOR SELECT USING (public.is_super_admin() OR public.is_admin());
CREATE POLICY "System insert audit logs" ON public.audit_logs FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Public read non-sensitive platform settings" ON public.platform_settings FOR SELECT USING (TRUE);
CREATE POLICY "Super admin update platform settings" ON public.platform_settings FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- STORAGE BUCKETS & POLICIES
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('avatars', 'avatars', TRUE, 2097152, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('offer-images', 'offer-images', TRUE, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('business-logos', 'business-logos', TRUE, 2097152, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

-- Strict avatar ownership policy: users can upload/update/delete ONLY in their own <uid>/ folder
CREATE POLICY "Public read avatars" ON storage.objects FOR SELECT USING (bucket_id = 'avatars');

CREATE POLICY "Users upload own avatar" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Users update own avatar" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Users delete own avatar" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
