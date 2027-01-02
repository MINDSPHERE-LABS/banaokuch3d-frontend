import type { Product } from '../types';

export interface PriceDisplaySummary {
  sellingPrice: number;
  originalPrice: number;
  hasDiscount: boolean;
  discountPercent: number;
  savings: number;
}

type PriceableItem =
  | Product
  | {
      price: number;
      discount_price?: number | null;
      price_a5?: number | null;
      selected_size?: string;
      custom_text?: string;
    };

/**
 * Resolve selling price and higher crossed-out MRP/original price regardless of
 * whether the catalog entry stored the lower selling price in `discount_price`
 * or `price` (with the higher comparison price in the other field).
 */
export const getPriceDisplay = (item: PriceableItem): PriceDisplaySummary => {
  if (!item) {
    return { sellingPrice: 0, originalPrice: 0, hasDiscount: false, discountPercent: 0, savings: 0 };
  }

  const rawPrice = typeof item.price === 'number' && item.price > 0 ? item.price : 0;
  const rawDiscount =
    typeof item.discount_price === 'number' && item.discount_price > 0 ? item.discount_price : 0;

  let sellingPrice = rawPrice;
  if ((('selected_size' in item && item.selected_size) || ('custom_text' in item && item.custom_text)) && rawPrice > 0) {
    sellingPrice = rawPrice;
  } else if (
    'price_a5' in item &&
    typeof item.price_a5 === 'number' &&
    item.price_a5 > 0
  ) {
    sellingPrice = item.price_a5;
  } else if (rawDiscount > 0 && rawPrice > 0) {
    sellingPrice = Math.min(rawPrice, rawDiscount);
  } else if (rawDiscount > 0) {
    sellingPrice = rawDiscount;
  }

  const higherCandidate =
    rawDiscount > 0 && rawPrice > 0 ? Math.max(rawPrice, rawDiscount) : rawPrice;
  const originalPrice = higherCandidate > sellingPrice ? higherCandidate : sellingPrice;
  const hasDiscount = sellingPrice > 0 && originalPrice > sellingPrice;
  const savings = hasDiscount ? Math.round(originalPrice - sellingPrice) : 0;
  const discountPercent = hasDiscount
    ? Math.round(((originalPrice - sellingPrice) / originalPrice) * 100)
    : 0;

  return { sellingPrice, originalPrice, hasDiscount, discountPercent, savings };
};

export const getEffectivePrice = (item: PriceableItem): number => {
  return getPriceDisplay(item).sellingPrice;
};
