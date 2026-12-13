export type UserRole = 'customer' | 'business_owner' | 'admin' | 'super_admin';

export type AvatarPreference = 'female' | 'male' | 'neutral';
export type AvatarType = AvatarPreference | 'uploaded';

export type OfferWorkflowStatus =
  | 'DRAFT'
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'SUSPENDED';

export type OfferLifecycleStatus =
  | 'DRAFT'
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'UPCOMING'
  | 'ACTIVE'
  | 'EXPIRED'
  | 'SUSPENDED';

export type BusinessVerificationStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'suspended';

export type DiscountType = 'percentage' | 'flat' | 'bogo' | 'bundle' | 'freebie';

export interface City {
  id: string;
  name: string;
  slug: string;
  state: string;
  country: string;
  latitude: number;
  longitude: number;
  default_radius_km: 5 | 10 | 15 | 25 | 50;
  is_active: boolean;
  is_featured: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface Locality {
  id: string;
  city_id: string;
  name: string;
  slug: string;
  pincode: string | null;
  latitude: number;
  longitude: number;
  is_popular: boolean;
  is_active: boolean;
  created_at: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  icon: string;
  description: string | null;
  color: string;
  display_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface UserProfile {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  city_id: string | null;
  preferred_locality_id: string | null;
  preferred_location: string | null;
  role: UserRole;
  avatar_url: string;
  avatar_type: AvatarType;
  avatar_preference: AvatarPreference;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Business {
  id: string;
  owner_id: string;
  name: string;
  slug: string;
  description: string;
  category_id: string | null;
  city_id: string;
  locality_id: string | null;
  address_line: string;
  latitude: number | null;
  longitude: number | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  logo_url: string | null;
  cover_url: string | null;
  verification_status: BusinessVerificationStatus;
  rejection_reason: string | null;
  is_featured: boolean;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface BusinessMember {
  id: string;
  business_id: string;
  user_id: string;
  member_role: 'owner' | 'manager' | 'staff';
  created_at: string;
}

export interface Offer {
  id: string;
  business_id: string;
  category_id: string;
  city_id: string;
  locality_id: string | null;
  title: string;
  slug: string;
  description: string;
  discount_type: DiscountType;
  discount_value: number;
  discount_label: string;
  original_price: number | null;
  offer_price: number | null;
  banner_url: string | null;
  start_date: string;
  end_date: string;
  terms: string;
  redemption_instructions: string;
  workflow_status: OfferWorkflowStatus;
  rejection_reason: string | null;
  is_featured: boolean;
  is_trending: boolean;
  is_demo: boolean;
  views_count: number;
  clicks_count: number;
  favourites_count: number;
  created_by: string;
  approved_by: string | null;
  approved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface OfferImage {
  id: string;
  offer_id: string;
  image_url: string;
  alt_text: string | null;
  display_order: number;
  created_at: string;
}

export interface Favourite {
  id: string;
  user_id: string;
  offer_id: string;
  created_at: string;
}

export interface RecentlyViewed {
  id: string;
  user_id: string;
  offer_id: string;
  viewed_at: string;
}

export interface OfferReport {
  id: string;
  offer_id: string;
  reporter_id: string;
  reason: string;
  details: string | null;
  status: 'open' | 'reviewing' | 'resolved' | 'dismissed';
  resolution_note: string | null;
  resolved_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface AppNotification {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'offer' | 'approval' | 'system';
  link: string | null;
  is_read: boolean;
  created_at: string;
}

export interface ApprovalHistory {
  id: string;
  entity_type: 'offer' | 'business';
  entity_id: string;
  action: 'submitted' | 'approved' | 'rejected' | 'suspended' | 'featured' | 'reopened';
  previous_status: string | null;
  new_status: string;
  reason: string | null;
  actor_id: string;
  actor_name?: string;
  created_at: string;
}

export interface AdminRoleRecord {
  id: string;
  name: string;
  slug: UserRole;
  description: string | null;
  permissions: string[];
  created_at: string;
  updated_at: string;
}

export interface AuditLog {
  id: string;
  actor_id: string | null;
  actor_email: string | null;
  actor_role: string | null;
  action: string;
  resource_type: string;
  resource_id: string | null;
  metadata: Record<string, unknown>;
  ip_address: string | null;
  created_at: string;
}

export interface PlatformSetting {
  key: string;
  value: unknown;
  description: string | null;
  updated_by: string | null;
  updated_at: string;
}

export interface OfferView extends Offer {
  lifecycle_status: OfferLifecycleStatus;
  business: Business;
  category: Category;
  city: City;
  locality: Locality | null;
  images: OfferImage[];
  distance_km: number | null;
  is_favourited?: boolean;
}

export interface BusinessView extends Business {
  category: Category | null;
  city: City;
  locality: Locality | null;
  live_offers_count: number;
  total_offers_count: number;
  distance_km: number | null;
}

export interface LocationContextState {
  citySlug: string;
  cityName: string;
  localitySlug: string | null;
  localityName: string | null;
  radiusKm: 5 | 10 | 15 | 25 | 50;
  lat: number | null;
  lng: number | null;
  source: 'manual' | 'gps';
}
