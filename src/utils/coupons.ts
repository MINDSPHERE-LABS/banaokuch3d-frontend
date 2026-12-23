import { useEffect, useState } from 'react';

export interface CheckoutCouponOffer {
  code: string;
  title: string;
  stubBadge: string;
  discountLabel: string;
  discountPercent: number;
  accentTheme: 'emerald' | 'navy';
  description: string;
}

export const CHECKOUT_COUPON_OFFERS: CheckoutCouponOffer[] = [
  {
    code: 'PREPAID15',
    title: 'Pay Online | Extra 15% off',
    stubBadge: 'ONLINE',
    discountLabel: '15% OFF',
    discountPercent: 15,
    accentTheme: 'emerald',
    description:
      'Pay the full order amount online via UPI, Card, or NetBanking and apply code PREPAID15 at checkout for an extra 15% instant discount plus ₹0 COD fee.'
  }
];

export const APPLIED_COUPON_STORAGE_KEY = 'bk3d_applied_coupon';
export const COUPON_CHANGE_EVENT = 'bk3d:coupon-change';

export function getSavedCouponCode(): string {
  try {
    return (sessionStorage.getItem(APPLIED_COUPON_STORAGE_KEY) || '').trim().toUpperCase();
  } catch {
    return '';
  }
}

export function saveCouponCode(code: string | null): void {
  const normalized = code ? code.trim().toUpperCase() : '';
  try {
    if (normalized) {
      sessionStorage.setItem(APPLIED_COUPON_STORAGE_KEY, normalized);
    } else {
      sessionStorage.removeItem(APPLIED_COUPON_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota / privacy mode restrictions
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(COUPON_CHANGE_EVENT, { detail: normalized }));
  }
}

export function useAppliedCouponCode(): [string, (code: string | null) => void] {
  const [code, setCode] = useState<string>(() => getSavedCouponCode());

  useEffect(() => {
    const syncFromStorage = () => setCode(getSavedCouponCode());
    window.addEventListener(COUPON_CHANGE_EVENT, syncFromStorage);
    window.addEventListener('storage', syncFromStorage);
    return () => {
      window.removeEventListener(COUPON_CHANGE_EVENT, syncFromStorage);
      window.removeEventListener('storage', syncFromStorage);
    };
  }, []);

  const updateCode = (next: string | null) => {
    saveCouponCode(next);
    setCode(next ? next.trim().toUpperCase() : '');
  };

  return [code, updateCode];
}

export interface ProductOfferSummary {
  lowAsPrice: number;
  discountPercent: number;
  savingsAmount: number;
  hasCustomOfferPrice: boolean;
}

/**
 * Compute online offer "Get this as low as" price, rupee savings, and percentage
 * reduction relative to the product's actual selling price. Falls back to 15% off
 * when no custom offer_price is configured.
 */
export function getProductOfferSummary(
  sellingPrice: number,
  offerPrice?: number | null,
  baseSellingPrice?: number | null
): ProductOfferSummary {
  if (!sellingPrice || sellingPrice <= 0) {
    return {
      lowAsPrice: 0,
      discountPercent: 15,
      savingsAmount: 0,
      hasCustomOfferPrice: false
    };
  }

  const refBase =
    baseSellingPrice && baseSellingPrice > 0 ? baseSellingPrice : sellingPrice;

  if (typeof offerPrice === 'number' && offerPrice > 0 && offerPrice < refBase) {
    const isBasePrice = Math.abs(sellingPrice - refBase) < 0.01;
    const ratio = (refBase - offerPrice) / refBase;
    const lowAsPrice = isBasePrice
      ? Math.round(offerPrice)
      : Math.max(1, Math.round(sellingPrice * (1 - ratio)));
    const savingsAmount = Math.max(0, Math.round(sellingPrice - lowAsPrice));
    const discountPercent = Math.max(1, Math.round((savingsAmount / sellingPrice) * 100));
    return {
      lowAsPrice,
      discountPercent,
      savingsAmount,
      hasCustomOfferPrice: true
    };
  }

  if (typeof offerPrice === 'number' && offerPrice > 0 && offerPrice < sellingPrice) {
    const lowAsPrice = Math.round(offerPrice);
    const savingsAmount = Math.max(0, Math.round(sellingPrice - lowAsPrice));
    const discountPercent = Math.max(1, Math.round((savingsAmount / sellingPrice) * 100));
    return {
      lowAsPrice,
      discountPercent,
      savingsAmount,
      hasCustomOfferPrice: true
    };
  }

  const lowAsPrice = Math.max(1, Math.round(sellingPrice * 0.85));
  const savingsAmount = Math.max(0, Math.round(sellingPrice - lowAsPrice));
  return {
    lowAsPrice,
    discountPercent: 15,
    savingsAmount,
    hasCustomOfferPrice: false
  };
}

export interface CouponEligibleItem {
  final_price: number;
  is_free?: boolean;
  offer_price?: number | null;
  price_a5?: number | null;
  custom_price_1?: number | null;
  selected_size?: string;
}

function getItemOfferSavings(item: CouponEligibleItem): number {
  const baseCandidate = item.selected_size
    ? (item.custom_price_1 ?? item.price_a5 ?? item.final_price)
    : item.final_price;
  const basePrice =
    baseCandidate && baseCandidate > 0 && baseCandidate <= item.final_price
      ? baseCandidate
      : item.final_price;
  return getProductOfferSummary(item.final_price, item.offer_price, basePrice).savingsAmount;
}

function computeCartOfferTotals(
  cartItems: CouponEligibleItem[],
  defaultPercent: number = 15
): { totalSelling: number; totalSavings: number; effectivePercent: number } {
  const paidItems = cartItems.filter((item) => !item.is_free && item.final_price > 0);
  if (paidItems.length === 0) {
    return { totalSelling: 0, totalSavings: 0, effectivePercent: defaultPercent };
  }

  let totalSelling = 0;
  let totalSavings = 0;
  for (const item of paidItems) {
    totalSelling += item.final_price;
    totalSavings += getItemOfferSavings(item);
  }

  const effectivePercent =
    totalSelling > 0 ? Math.max(1, Math.round((totalSavings / totalSelling) * 100)) : defaultPercent;

  return { totalSelling, totalSavings, effectivePercent };
}

export function getCheckoutOfferPercent(
  cartItems?: CouponEligibleItem[],
  defaultPercent: number = 15
): number {
  if (!cartItems || cartItems.length === 0) return defaultPercent;
  return computeCartOfferTotals(cartItems, defaultPercent).effectivePercent;
}

export function validateCheckoutCoupon(
  rawCode: string,
  subtotal: number,
  cartItems?: CouponEligibleItem[]
): {
  valid: boolean;
  discountAmount: number;
  effectivePercent: number;
  offer?: CheckoutCouponOffer;
  message: string;
} {
  const normalized = rawCode.trim().toUpperCase();
  if (!normalized) {
    return { valid: false, discountAmount: 0, effectivePercent: 15, message: 'Enter a coupon code.' };
  }

  const matched = CHECKOUT_COUPON_OFFERS.find((o) => o.code === normalized);
  if (!matched) {
    return {
      valid: false,
      discountAmount: 0,
      effectivePercent: 15,
      message: 'Invalid code. Try PREPAID15.'
    };
  }

  let discountAmount = 0;
  let effectivePercent = matched.discountPercent;

  if (cartItems && cartItems.length > 0) {
    const totals = computeCartOfferTotals(cartItems, matched.discountPercent);
    discountAmount = Math.min(subtotal, Math.max(0, Math.round(totals.totalSavings)));
    effectivePercent =
      subtotal > 0 ? Math.max(1, Math.round((discountAmount / subtotal) * 100)) : totals.effectivePercent;
  } else {
    discountAmount = Math.max(0, Math.round((subtotal * matched.discountPercent) / 100));
  }

  return {
    valid: true,
    discountAmount,
    effectivePercent,
    offer: matched,
    message: `${matched.code} applied — Extra ${effectivePercent}% off (-₹${discountAmount.toLocaleString('en-IN')})`
  };
}

export interface GroupCouponOfferSummary {
  hasOfferApplied: boolean;
  offeredUnitPrice: number;
  offeredTotalPrice: number;
  originalTotalPrice: number;
  savingsAmount: number;
}

export function getGroupCouponOffer(
  group: {
    is_free?: boolean;
    unit_final_price: number;
    total_final_price: number;
    quantity: number;
    sample_item: Omit<CouponEligibleItem, 'final_price'>;
  },
  rawCode: string
): GroupCouponOfferSummary {
  const originalTotalPrice = group.total_final_price;
  const normalized = (rawCode || '').trim().toUpperCase();
  const isKnownOffer = Boolean(
    normalized && CHECKOUT_COUPON_OFFERS.some((o) => o.code === normalized)
  );

  if (!isKnownOffer || group.is_free || group.unit_final_price <= 0 || originalTotalPrice <= 0) {
    return {
      hasOfferApplied: false,
      offeredUnitPrice: group.unit_final_price,
      offeredTotalPrice: originalTotalPrice,
      originalTotalPrice,
      savingsAmount: 0
    };
  }

  const unitSavings = getItemOfferSavings({
    ...group.sample_item,
    final_price: group.unit_final_price
  });
  const totalSavings = Math.min(originalTotalPrice, Math.max(0, unitSavings * group.quantity));
  const offeredTotalPrice = Math.max(0, originalTotalPrice - totalSavings);

  return {
    hasOfferApplied: totalSavings > 0,
    offeredUnitPrice: Math.max(0, group.unit_final_price - unitSavings),
    offeredTotalPrice,
    originalTotalPrice,
    savingsAmount: totalSavings
  };
}

export function getAppliedCartPricing(
  cartItems: CouponEligibleItem[],
  rawCode: string
): {
  subtotal: number;
  discountAmount: number;
  effectivePercent: number;
  finalSubtotal: number;
  appliedCode: string;
  valid: boolean;
} {
  const subtotal = cartItems.reduce((sum, item) => sum + item.final_price, 0);
  const normalized = (rawCode || '').trim().toUpperCase();
  if (!normalized || subtotal <= 0) {
    return {
      subtotal,
      discountAmount: 0,
      effectivePercent: getCheckoutOfferPercent(cartItems),
      finalSubtotal: subtotal,
      appliedCode: normalized,
      valid: false
    };
  }
  const validation = validateCheckoutCoupon(normalized, subtotal, cartItems);
  const discountAmount = validation.valid ? validation.discountAmount : 0;
  return {
    subtotal,
    discountAmount,
    effectivePercent: validation.effectivePercent,
    finalSubtotal: Math.max(0, subtotal - discountAmount),
    appliedCode: normalized,
    valid: validation.valid
  };
}
