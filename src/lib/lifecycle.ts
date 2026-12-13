import type {
  BusinessVerificationStatus,
  DiscountType,
  Offer,
  OfferLifecycleStatus,
  OfferWorkflowStatus,
} from './types';

export function computeOfferLifecycleStatus(
  workflowStatus: OfferWorkflowStatus,
  startDateIso: string,
  endDateIso: string,
  businessVerificationStatus: BusinessVerificationStatus,
  now: Date = new Date()
): OfferLifecycleStatus {
  if (
    workflowStatus === 'SUSPENDED' ||
    businessVerificationStatus === 'suspended'
  ) {
    return 'SUSPENDED';
  }
  if (workflowStatus === 'DRAFT') return 'DRAFT';
  if (workflowStatus === 'PENDING') return 'PENDING';
  if (workflowStatus === 'REJECTED') return 'REJECTED';

  if (
    workflowStatus === 'APPROVED' &&
    businessVerificationStatus === 'approved'
  ) {
    const start = new Date(startDateIso).getTime();
    const end = new Date(endDateIso).getTime();
    const current = now.getTime();
    if (current < start) return 'UPCOMING';
    if (current > end) return 'EXPIRED';
    return 'ACTIVE';
  }

  return workflowStatus;
}

/**
 * Public discovery feeds (Homepage, Explore Offers, Category pages) MUST only
 * surface genuinely approved offers belonging to approved businesses whose
 * current time is inside [start_date, end_date].
 */
export function isOfferPubliclyLive(
  offer: Pick<Offer, 'workflow_status' | 'start_date' | 'end_date'>,
  businessVerificationStatus: BusinessVerificationStatus,
  now: Date = new Date()
): boolean {
  return (
    computeOfferLifecycleStatus(
      offer.workflow_status,
      offer.start_date,
      offer.end_date,
      businessVerificationStatus,
      now
    ) === 'ACTIVE'
  );
}

/**
 * Offer Detail pages may also clearly show UPCOMING and EXPIRED states for
 * already-approved offers from approved businesses, while blocking unapproved/draft/suspended offers
 * from guest/public view.
 */
export function isOfferPubliclyViewableOnDetail(
  offer: Pick<Offer, 'workflow_status' | 'start_date' | 'end_date'>,
  businessVerificationStatus: BusinessVerificationStatus,
  now: Date = new Date()
): boolean {
  const status = computeOfferLifecycleStatus(
    offer.workflow_status,
    offer.start_date,
    offer.end_date,
    businessVerificationStatus,
    now
  );
  return status === 'ACTIVE' || status === 'UPCOMING' || status === 'EXPIRED';
}

export function formatDiscountLabel(
  discountType: DiscountType,
  discountValue: number
): string {
  switch (discountType) {
    case 'percentage':
      return `${Math.round(discountValue)}% OFF`;
    case 'flat':
      return `₹${Math.round(discountValue)} OFF`;
    case 'bogo':
      return 'BUY 1 GET 1';
    case 'bundle':
      return discountValue > 0 ? `BUNDLE • ${Math.round(discountValue)}% OFF` : 'COMBO DEAL';
    case 'freebie':
      return 'FREE GIFT';
    default:
      return 'SPECIAL OFFER';
  }
}

export interface OfferValidationInput {
  title?: string;
  description?: string;
  category_id?: string;
  discount_type?: DiscountType;
  discount_value?: number;
  original_price?: number | null;
  offer_price?: number | null;
  start_date?: string;
  end_date?: string;
  terms?: string;
  redemption_instructions?: string;
}

export function validateOfferSubmission(input: OfferValidationInput): string | null {
  if (!input.title || input.title.trim().length < 5) {
    return 'Offer title must be at least 5 characters.';
  }
  if (!input.description || input.description.trim().length < 20) {
    return 'Offer description must be at least 20 characters.';
  }
  if (!input.category_id) {
    return 'Please select a valid category.';
  }
  if (
    !input.discount_type ||
    !['percentage', 'flat', 'bogo', 'bundle', 'freebie'].includes(input.discount_type)
  ) {
    return 'Please select a valid discount type.';
  }
  const discountVal = Number(input.discount_value ?? 0);
  if (Number.isNaN(discountVal) || discountVal < 0) {
    return 'Discount value must be 0 or greater.';
  }
  if (input.discount_type === 'percentage' && (discountVal <= 0 || discountVal > 95)) {
    return 'Percentage discount must be between 1% and 95%.';
  }
  if (input.discount_type === 'flat' && discountVal <= 0) {
    return 'Flat discount amount must be greater than ₹0.';
  }
  if (
    input.original_price !== null &&
    input.original_price !== undefined &&
    input.original_price < 0
  ) {
    return 'Original price cannot be negative.';
  }
  if (
    input.offer_price !== null &&
    input.offer_price !== undefined &&
    input.offer_price < 0
  ) {
    return 'Offer price cannot be negative.';
  }
  if (
    input.original_price !== null &&
    input.original_price !== undefined &&
    input.offer_price !== null &&
    input.offer_price !== undefined &&
    input.offer_price > input.original_price
  ) {
    return 'Offer price cannot exceed original price.';
  }
  if (!input.start_date || !input.end_date) {
    return 'Start date and end date are required.';
  }
  const start = new Date(input.start_date);
  const end = new Date(input.end_date);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return 'Invalid start or end date.';
  }
  if (end <= start) {
    return 'End date must be after start date.';
  }
  if (!input.terms || input.terms.trim().length < 10) {
    return 'Please enter clear terms and conditions (at least 10 characters).';
  }
  if (
    !input.redemption_instructions ||
    input.redemption_instructions.trim().length < 10
  ) {
    return 'Please provide redemption instructions (at least 10 characters).';
  }
  return null;
}

export function getDaysRemaining(endDateIso: string, now: Date = new Date()): number {
  const diffMs = new Date(endDateIso).getTime() - now.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
