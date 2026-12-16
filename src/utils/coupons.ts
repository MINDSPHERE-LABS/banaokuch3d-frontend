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

export function getSavedCouponCode(): string {
  try {
    return (sessionStorage.getItem(APPLIED_COUPON_STORAGE_KEY) || '').trim().toUpperCase();
  } catch {
    return '';
  }
}

export function saveCouponCode(code: string | null): void {
  try {
    if (code && code.trim()) {
      sessionStorage.setItem(APPLIED_COUPON_STORAGE_KEY, code.trim().toUpperCase());
    } else {
      sessionStorage.removeItem(APPLIED_COUPON_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota / privacy mode restrictions
  }
}

export function validateCheckoutCoupon(
  rawCode: string,
  subtotal: number
): {
  valid: boolean;
  discountAmount: number;
  offer?: CheckoutCouponOffer;
  message: string;
} {
  const normalized = rawCode.trim().toUpperCase();
  if (!normalized) {
    return { valid: false, discountAmount: 0, message: 'Enter a coupon code.' };
  }

  const matched = CHECKOUT_COUPON_OFFERS.find((o) => o.code === normalized);
  if (!matched) {
    return {
      valid: false,
      discountAmount: 0,
      message: 'Invalid code. Try PREPAID15.'
    };
  }

  const discountAmount = Math.max(0, Math.round((subtotal * matched.discountPercent) / 100));
  return {
    valid: true,
    discountAmount,
    offer: matched,
    message: `${matched.code} applied — Extra ${matched.discountPercent}% off (-₹${discountAmount.toLocaleString('en-IN')})`
  };
}
