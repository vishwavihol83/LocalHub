-- LocalHub Seed Data (Cities, Localities, Categories, Admin Roles, Platform Settings, and Clearly-Labeled DEMO Data)
-- Run after 001_initial_schema.sql and 002_rls_and_storage.sql

-- 1. CITIES (Ahmedabad & Gandhinagar active; All-India expansion ready)
INSERT INTO public.cities (id, name, slug, state, country, latitude, longitude, default_radius_km, is_active, is_featured, display_order)
VALUES
  ('11111111-1111-4111-8111-111111111101', 'Ahmedabad', 'ahmedabad', 'Gujarat', 'India', 23.0225, 72.5714, 15, TRUE, TRUE, 1),
  ('11111111-1111-4111-8111-111111111102', 'Gandhinagar', 'gandhinagar', 'Gujarat', 'India', 23.2156, 72.6369, 15, TRUE, TRUE, 2),
  ('11111111-1111-4111-8111-111111111103', 'Vadodara', 'vadodara', 'Gujarat', 'India', 22.3072, 73.1812, 15, FALSE, FALSE, 3),
  ('11111111-1111-4111-8111-111111111104', 'Surat', 'surat', 'Gujarat', 'India', 21.1702, 72.8311, 15, FALSE, FALSE, 4)
ON CONFLICT (slug) DO NOTHING;

-- 2. LOCALITIES (Ahmedabad & Gandhinagar)
INSERT INTO public.localities (id, city_id, name, slug, pincode, latitude, longitude, is_popular)
VALUES
  ('22222222-2222-4222-8222-222222222101', '11111111-1111-4111-8111-111111111101', 'SG Highway', 'sg-highway', '380054', 23.0469, 72.5177, TRUE),
  ('22222222-2222-4222-8222-222222222102', '11111111-1111-4111-8111-111111111101', 'Navrangpura', 'navrangpura', '380009', 23.0365, 72.5611, TRUE),
  ('22222222-2222-4222-8222-222222222103', '11111111-1111-4111-8111-111111111101', 'Satellite', 'satellite', '380015', 23.0261, 72.5227, TRUE),
  ('22222222-2222-4222-8222-222222222104', '11111111-1111-4111-8111-111111111101', 'Prahlad Nagar', 'prahlad-nagar', '380015', 23.0124, 72.5105, TRUE),
  ('22222222-2222-4222-8222-222222222105', '11111111-1111-4111-8111-111111111101', 'Sindhu Bhavan Road', 'sindhu-bhavan-road', '380059', 23.0419, 72.4966, TRUE),
  ('22222222-2222-4222-8222-222222222106', '11111111-1111-4111-8111-111111111101', 'CG Road', 'cg-road', '380006', 23.0287, 72.5588, TRUE),
  ('22222222-2222-4222-8222-222222222107', '11111111-1111-4111-8111-111111111101', 'Bodakdev', 'bodakdev', '380054', 23.0422, 72.5076, FALSE),
  ('22222222-2222-4222-8222-222222222108', '11111111-1111-4111-8111-111111111101', 'Vastrapur', 'vastrapur', '380015', 23.0350, 72.5293, FALSE),
  ('22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111102', 'Kudasan', 'kudasan', '382421', 23.1817, 72.6289, TRUE),
  ('22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111102', 'Sargasan', 'sargasan', '382421', 23.1929, 72.6184, TRUE),
  ('22222222-2222-4222-8222-222222222203', '11111111-1111-4111-8111-111111111102', 'Infocity', 'infocity', '382007', 23.1939, 72.6337, TRUE),
  ('22222222-2222-4222-8222-222222222204', '11111111-1111-4111-8111-111111111102', 'Sector 11', 'sector-11', '382011', 23.2230, 72.6462, TRUE),
  ('22222222-2222-4222-8222-222222222205', '11111111-1111-4111-8111-111111111102', 'Sector 21', 'sector-21', '382021', 23.2356, 72.6512, FALSE),
  ('22222222-2222-4222-8222-222222222206', '11111111-1111-4111-8111-111111111102', 'GIFT City', 'gift-city', '382355', 23.1623, 72.6836, TRUE)
ON CONFLICT (city_id, slug) DO NOTHING;

-- 3. CATEGORIES
INSERT INTO public.categories (id, name, slug, icon, description, color, display_order)
VALUES
  ('33333333-3333-4333-8333-333333333101', 'Restaurants & Cafes', 'restaurants-cafes', 'utensils', 'Dining, specialty coffee, bakeries, and local culinary experiences.', '#2457D6', 1),
  ('33333333-3333-4333-8333-333333333102', 'Shopping & Fashion', 'shopping-fashion', 'shopping-bag', 'Boutiques, ethnic wear, footwear, and lifestyle retail.', '#1D4ED8', 2),
  ('33333333-3333-4333-8333-333333333103', 'Beauty & Wellness', 'beauty-wellness', 'sparkles', 'Salons, spas, skincare clinics, and grooming studios.', '#0F766E', 3),
  ('33333333-3333-4333-8333-333333333104', 'Fitness & Lifestyle', 'fitness-lifestyle', 'dumbbell', 'Gyms, yoga studios, pilates, and wellness memberships.', '#15966B', 4),
  ('33333333-3333-4333-8333-333333333105', 'Electronics', 'electronics', 'cpu', 'Smartphones, laptops, accessories, and repair services.', '#14264B', 5),
  ('33333333-3333-4333-8333-333333333106', 'Education', 'education', 'graduation-cap', 'Coaching, workshops, language courses, and skill bootcamps.', '#2563EB', 6),
  ('33333333-3333-4333-8333-333333333107', 'Events & Experiences', 'events-experiences', 'ticket', 'Live shows, pottery workshops, comedy nights, and city tours.', '#4338CA', 7),
  ('33333333-3333-4333-8333-333333333108', 'Home & Services', 'home-services', 'wrench', 'Home decor, cleaning, laundry, and appliance care.', '#0369A1', 8)
ON CONFLICT (slug) DO NOTHING;

-- 4. ADMIN ROLES
INSERT INTO public.admin_roles (name, slug, description, permissions)
VALUES
  ('Customer', 'customer', 'Browse offers, save favourites, manage profile and submit reports.', '["browse_offers","manage_favourites","submit_reports","manage_own_profile"]'::jsonb),
  ('Business Owner', 'business_owner', 'Manage business profile, submit offers for approval, and view offer analytics.', '["manage_own_business","submit_offers","view_own_analytics","manage_own_profile"]'::jsonb),
  ('Platform Admin', 'admin', 'Approve/reject offers, verify businesses, manage categories, reports, and featured deals.', '["verify_businesses","approve_offers","manage_categories","resolve_reports","feature_offers","view_analytics"]'::jsonb),
  ('Super Admin', 'super_admin', 'Full platform governance: manage admins, role permissions, cities, settings, and security logs.', '["all","manage_admins","manage_roles","manage_cities","manage_platform_settings","view_audit_logs","security_controls"]'::jsonb)
ON CONFLICT (slug) DO NOTHING;

-- 5. PLATFORM SETTINGS
INSERT INTO public.platform_settings (key, value, description)
VALUES
  ('default_city_slug', '"ahmedabad"'::jsonb, 'Default discovery city for new guests'),
  ('allowed_radii_km', '[5, 10, 15, 25, 50]'::jsonb, 'Supported discovery radius options in kilometers'),
  ('require_admin_offer_approval', 'true'::jsonb, 'Require admin approval before any submitted offer goes LIVE'),
  ('require_business_verification', 'true'::jsonb, 'Require business verification before offers are publicly visible'),
  ('demo_mode_label', '"DEMO"'::jsonb, 'Badge label applied to sample demonstration offers'),
  ('max_avatar_size_bytes', '2097152'::jsonb, 'Maximum avatar upload size (2 MB)')
ON CONFLICT (key) DO NOTHING;
