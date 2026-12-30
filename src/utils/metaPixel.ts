import type { Product } from '../types';
import { getEffectivePrice } from './price';

declare global {
  interface Window {
    fbq?: (...args: any[]) => void;
    _fbq?: any;
  }
}

export const META_PIXEL_ID: string =
  (import.meta.env.VITE_META_PIXEL_ID as string | undefined)?.trim() || '1530836939190321';

const trackedPurchaseIds = new Set<string>();
const PURCHASE_STORAGE_KEY = 'bk3d_tracked_meta_purchases';

function getFbq(): ((...args: any[]) => void) | null {
  if (typeof window === 'undefined' || typeof window.fbq !== 'function') {
    return null;
  }
  return window.fbq;
}

function getProductId(product: Partial<Product> & { _id?: string; product_id?: string }): string {
  return String(product.product_id || product.id || product._id || product.SKU || product.slug || product.title || '');
}

function hasTrackedPurchase(orderId: string): boolean {
  if (trackedPurchaseIds.has(orderId)) return true;
  try {
    const raw = sessionStorage.getItem(PURCHASE_STORAGE_KEY);
    if (!raw) return false;
    const list = JSON.parse(raw);
    return Array.isArray(list) && list.includes(orderId);
  } catch {
    return false;
  }
}

function markPurchaseTracked(orderId: string): void {
  trackedPurchaseIds.add(orderId);
  try {
    const raw = sessionStorage.getItem(PURCHASE_STORAGE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    const next = Array.isArray(list) ? list : [];
    if (!next.includes(orderId)) {
      next.push(orderId);
      sessionStorage.setItem(PURCHASE_STORAGE_KEY, JSON.stringify(next.slice(-50)));
    }
  } catch {
    // Ignore storage restrictions
  }
}

export function trackPageView(): void {
  const fbq = getFbq();
  if (!fbq) return;
  try {
    fbq('track', 'PageView');
  } catch {
    // Non-blocking analytics
  }
}

export function trackViewContent(product: Product): void {
  const fbq = getFbq();
  if (!fbq || !product) return;
  try {
    const contentId = getProductId(product);
    const price = Number(getEffectivePrice(product)) || 0;
    fbq('track', 'ViewContent', {
      content_ids: contentId ? [contentId] : [],
      content_name: product.title,
      content_category: product.category || '3D Prints',
      content_type: 'product',
      value: price,
      currency: 'INR'
    });
  } catch {
    // Non-blocking analytics
  }
}

export function trackAddToCart(items: { product: Product; quantity?: number; unitPrice?: number }[]): void {
  const fbq = getFbq();
  if (!fbq || !items || items.length === 0) return;
  try {
    const contentIds: string[] = [];
    const contents: { id: string; quantity: number; item_price: number }[] = [];
    let totalValue = 0;

    for (const entry of items) {
      const qty = Math.max(1, entry.quantity ?? 1);
      const id = getProductId(entry.product);
      const unitPrice = Number(entry.unitPrice ?? getEffectivePrice(entry.product)) || 0;
      if (id && !contentIds.includes(id)) contentIds.push(id);
      if (id) contents.push({ id, quantity: qty, item_price: unitPrice });
      totalValue += unitPrice * qty;
    }

    fbq('track', 'AddToCart', {
      content_ids: contentIds,
      contents,
      content_type: 'product',
      value: Math.round(totalValue * 100) / 100,
      currency: 'INR'
    });
  } catch {
    // Non-blocking analytics
  }
}

export function trackInitiateCheckout(cart: Product[], totalValue: number): void {
  const fbq = getFbq();
  if (!fbq || !cart || cart.length === 0) return;
  try {
    const contentIds = Array.from(
      new Set(cart.map((it) => getProductId(it)).filter(Boolean))
    );
    fbq('track', 'InitiateCheckout', {
      content_ids: contentIds,
      content_type: 'product',
      num_items: cart.length,
      value: Math.round((Number(totalValue) || 0) * 100) / 100,
      currency: 'INR'
    });
  } catch {
    // Non-blocking analytics
  }
}

export function trackPurchase(order: any): void {
  const fbq = getFbq();
  if (!fbq || !order) return;
  try {
    const orderId = String(order.order_id || '').trim();
    if (orderId && hasTrackedPurchase(orderId)) return;

    const rawItems: any[] = Array.isArray(order.items) ? order.items : [];
    const contentIds = Array.from(
      new Set(rawItems.map((it) => getProductId(it)).filter(Boolean))
    );
    const value = Math.round((Number(order.grand_total ?? order.subtotal) || 0) * 100) / 100;

    const payload = {
      content_ids: contentIds,
      content_type: 'product',
      num_items: rawItems.length,
      value,
      currency: 'INR'
    };

    if (orderId) {
      fbq('track', 'Purchase', payload, { eventID: orderId });
      markPurchaseTracked(orderId);
    } else {
      fbq('track', 'Purchase', payload);
    }
  } catch {
    // Non-blocking analytics
  }
}
