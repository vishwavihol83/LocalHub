# LocalHub — Discover More. Save More. Live Local.

LocalHub is a local offers discovery marketplace starting in **Ahmedabad** and **Gandhinagar** (Gujarat) and architected to scale across **All India**.

## Key Features
- **100% Guest-Accessible Public Discovery**: Browse offers, search, filter by city/locality/radius (5–50 km)/category/discount/price, inspect business profiles, and view offer details with zero login required.
- **Location & City Engine**: Manual selection for Ahmedabad & Gandhinagar, locality filtering, optional browser geolocation (never forced), and accurate Haversine distances only when coordinates are present.
- **Offer Lifecycle & Moderation Engine**: Business owners submit offers as `DRAFT` or `PENDING`. Admins approve or reject (with mandatory reason). Approved offers transition through `UPCOMING`, `ACTIVE`, and `EXPIRED` automatically based on validity dates.
- **Four Role-Based Dashboards**:
  - **Customer**: `/dashboard/customer`
  - **Business Owner**: `/dashboard/business`
  - **Admin**: `/dashboard/admin`
  - **Super Admin**: `/dashboard/super-admin`
- **Smart User Profile, Avatar & Photo Crop System** (`/profile`):
  - Select **Female Avatar**, **Male Avatar**, **Neutral Avatar**, or **Upload My Own Photo** (JPG, JPEG, PNG, WEBP up to 2 MB).
  - Interactive circular pan, zoom in/out, and HTML5 Canvas crop before upload.
  - Replace uploaded photo or remove uploaded photo to restore the selected default avatar.

## Quick Start (Local Demo Sandbox Mode)
When Supabase environment variables are not configured, LocalHub runs transparently in **Demo Sandbox Mode** with a persistent local database in `.localhub-data/` and clearly labeled `DEMO` records.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Demo Sandbox Accounts (Password: `Demo@1234`)
- **Customer**: `aarav@localhub.demo`
- **Customer 2**: `priya@localhub.demo`
- **Business Owner**: `owner@localhub.demo`
- **Admin**: `admin@localhub.demo`
- **Super Admin**: `superadmin@localhub.demo`

## Production Deployment & Supabase Setup
See [DEPLOYMENT.md](./DEPLOYMENT.md) for full Supabase SQL migrations, RLS & Storage bucket instructions, environment variables, and production build steps.
