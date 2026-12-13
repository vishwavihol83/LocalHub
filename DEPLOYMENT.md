# LocalHub — Production Deployment & Supabase Setup Guide

## 1. Environment Variables
Copy `.env.example` to `.env.local` (or configure in Vercel / your hosting provider):

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY=YOUR_SUPABASE_SERVICE_ROLE_KEY
LOCALHUB_SESSION_SECRET=replace-with-32-plus-char-random-secret
NEXT_PUBLIC_SITE_URL=https://your-domain.com
```

> **Note:** Never expose `SUPABASE_SERVICE_ROLE_KEY` or `LOCALHUB_SESSION_SECRET` in client-side code.

## 2. Supabase Database & Storage Setup
Run the SQL migration files in `supabase/migrations/` in exact order via the Supabase SQL Editor (or Supabase CLI `supabase db push`):

1. `supabase/migrations/001_initial_schema.sql` — Creates all 16 relational tables (`cities`, `localities`, `profiles`, `categories`, `businesses`, `business_members`, `offers`, `offer_images`, `favourites`, `recently_viewed`, `reports`, `notifications`, `approval_history`, `admin_roles`, `audit_logs`, `platform_settings`), indexes, constraints, and `compute_offer_lifecycle_status`.
2. `supabase/migrations/002_rls_and_storage.sql` — Enables Row Level Security on all 16 tables, creates the `on_auth_user_created` profile trigger, sets up the `avatars`, `offer-images`, and `business-logos` Storage buckets, and enforces owner-only avatar storage policies.
3. `supabase/migrations/003_seed_data.sql` — Seeds Ahmedabad & Gandhinagar cities, localities, 8 categories, admin role definitions, and platform settings.

## 3. Supabase Authentication Settings
In **Supabase Dashboard → Authentication → URL Configuration**:
- Set **Site URL** to `https://your-domain.com` (or `http://localhost:3000` for local dev).
- Add `https://your-domain.com/api/auth/callback` to **Redirect URLs**.
- Enable **Email** provider (and email confirmations if desired).

## 4. Build & Verify
```bash
npm ci
npm run lint
npm run build
npm start
```

## 5. Demo Mode vs. Live Supabase Mode
- If `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are empty, LocalHub automatically runs in **Local Demo Sandbox Mode** (explicitly displayed in the footer and Super Admin Security view).
- Once valid Supabase credentials are set, LocalHub uses Supabase Authentication, PostgreSQL, and Storage (`avatars` bucket).

## 6. Outstanding Integration Checklist (Before Go-Live)
- [ ] Provision a Supabase project and run migrations `001`–`003`.
- [ ] Populate `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`.
- [ ] Configure custom SMTP in Supabase for transactional password reset & verification emails.
- [ ] Create your first production `super_admin` profile in Supabase and deactivate demo seed listings before launch.
