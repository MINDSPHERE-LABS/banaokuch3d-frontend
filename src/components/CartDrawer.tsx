import React, { useMemo } from 'react';
import { 
  X, ShoppingBag, Trash2, Plus, Minus, ArrowRight, ShieldCheck, 
  Truck, Flame, CheckCircle2, Tag 
} from 'lucide-react';
import type { Product, StoreSettings } from '../types';
import { ProductMedia } from './ProductMedia';
import { calculateCartItems, groupCalculatedCartItems, type GroupedCartItem } from '../utils/cartOffers';
import {
  getAppliedCartPricing,
  getCheckoutOfferPercent,
  getGroupCouponOffer,
  useAppliedCouponCode
} from '../utils/coupons';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cart: Product[];
  onRemoveItem: (index: number) => void;
  onIncreaseGroup?: (group: GroupedCartItem) => void;
  onDecreaseGroup?: (group: GroupedCartItem) => void;
  onRemoveGroup?: (group: GroupedCartItem) => void;
  onProceedToCheckout: () => void;
  onViewProduct?: (product: Product) => void;
  storeSettings?: StoreSettings;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  onClose,
  cart,
  onRemoveItem,
  onIncreaseGroup,
  onDecreaseGroup,
  onRemoveGroup,
  onProceedToCheckout,
  onViewProduct,
  storeSettings
}) => {
  // Lock background scroll when drawer is open
  React.useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  // Handle escape key
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const [appliedCoupon, setAppliedCoupon] = useAppliedCouponCode();

  const calculatedItems = useMemo(() => calculateCartItems(cart), [cart]);
  const groupedItems = useMemo(() => groupCalculatedCartItems(calculatedItems), [calculatedItems]);

  const subtotal = useMemo(() => {
    return calculatedItems.reduce((acc, item) => acc + item.final_price, 0);
  }, [calculatedItems]);

  const cartOffer = useMemo(
    () => getAppliedCartPricing(calculatedItems, appliedCoupon),
    [calculatedItems, appliedCoupon]
  );
  const displayTotal = cartOffer.finalSubtotal;

  const originalTotal = useMemo(() => {
    return calculatedItems.reduce((acc, item) => acc + (item.original_unit_price || item.price || 0), 0);
  }, [calculatedItems]);

  const totalDiscount = originalTotal - subtotal;
  const freeItemsCount = calculatedItems.filter(item => item.is_free).length;
  const availableOfferPercent = useMemo(() => getCheckoutOfferPercent(calculatedItems), [calculatedItems]);

  const threshold = storeSettings?.delivery_charge_threshold ?? 999;
  const progressPercent = Math.min(100, Math.round((displayTotal / threshold) * 100));
  const amountForFreeDelivery = Math.max(0, threshold - displayTotal);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden select-none animate-in fade-in duration-200">
      {/* Backdrop */}
      <div 
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-xs transition-opacity cursor-pointer"
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-white shadow-2xl flex flex-col justify-between animate-in slide-in-from-right duration-300 border-l border-gray-150">
          
          {/* 1. Header */}
          <div className="p-4 sm:p-5 border-b border-gray-100 flex items-center justify-between bg-white z-10">
            <div className="flex items-center gap-2">
              <ShoppingBag size={20} className="text-gray-950" />
              <h2 className="text-base sm:text-lg font-display font-black text-gray-950 uppercase tracking-tight">
                Your Bag
              </h2>
              <span className="text-xs font-black bg-zinc-950 text-white px-2 py-0.5 rounded-full">
                {cart.length}
              </span>
            </div>

            <button
              onClick={onClose}
              className="p-2 rounded-xl text-gray-500 hover:text-black hover:bg-gray-100 transition-colors cursor-pointer"
              aria-label="Close cart drawer"
            >
              <X size={20} />
            </button>
          </div>

          {/* 2. Free Delivery Meter */}
          <div className="px-4 sm:px-5 py-3 bg-zinc-50 border-b border-gray-100">
            <div className="flex items-center justify-between text-xs mb-1.5 font-bold">
              {displayTotal >= threshold ? (
                <span className="text-emerald-700 flex items-center gap-1.5 font-black uppercase tracking-wider text-[11px]">
                  <CheckCircle2 size={14} className="text-emerald-600" />
                  🎉 You unlocked FREE Delivery across India!
                </span>
              ) : (
                <span className="text-gray-700 text-[11px] font-semibold">
                  Add <strong className="text-gray-950 font-black">₹{amountForFreeDelivery}</strong> more for <span className="text-emerald-600 uppercase font-black">FREE Delivery</span>
                </span>
              )}
              <span className="text-gray-400 font-bold text-[10px]">{progressPercent}%</span>
            </div>
            <div className="w-full bg-gray-200 h-1.5 rounded-full overflow-hidden">
              <div 
                className={`h-full transition-all duration-500 rounded-full ${
                  displayTotal >= threshold ? 'bg-emerald-500' : 'bg-gradient-to-r from-amber-400 to-amber-600'
                }`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          {/* 3. Applied Offers Banner (if any free items) */}
          {freeItemsCount > 0 && (
            <div className="px-4 sm:px-5 py-2 bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-amber-500/15 border-b border-amber-200/80 flex items-center justify-between text-xs">
              <div className="flex items-center gap-1.5 font-black text-amber-900 uppercase tracking-wider text-[10px]">
                <Flame size={13} className="text-amber-600 fill-amber-500/30" />
                <span>PACK OFFER APPLIED: {freeItemsCount} FREE {freeItemsCount === 1 ? 'LOGO' : 'LOGOS'}</span>
              </div>
              <span className="text-emerald-700 font-black text-[11px]">
                -₹{totalDiscount.toFixed(0)}
              </span>
            </div>
          )}

          {/* 4. Cart Items List */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 divide-y divide-gray-100">
            {groupedItems.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-12">
                <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center text-gray-400 mb-4">
                  <ShoppingBag size={28} />
                </div>
                <h3 className="text-base font-display font-black text-gray-950 uppercase tracking-tight">
                  Your bag is empty
                </h3>
                <p className="text-xs text-gray-500 mt-1 max-w-xs">
                  Discover trending anime, supercars, devotionals, and aesthetic wall sets.
                </p>
                <button
                  onClick={onClose}
                  className="mt-6 px-6 py-2.5 rounded-full bg-zinc-950 text-white font-black text-xs uppercase tracking-wider hover:bg-zinc-800 transition-colors shadow-xs cursor-pointer"
                >
                  Start Shopping
                </button>
              </div>
            ) : (
              groupedItems.map((group, groupIdx) => {
                const item = group.sample_item;
                const unitPrice = group.original_unit_price || item.original_unit_price || item.price || 89;
                const isGroupFree = group.is_free;
                const itemOffer = getGroupCouponOffer(group, appliedCoupon);

                return (
                  <div key={group.group_id || groupIdx} className="pt-3.5 first:pt-0 flex gap-3 sm:gap-4 items-start">
                    {/* Thumbnail (Click to open product page) */}
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onViewProduct?.(item);
                      }}
                      className="w-16 h-16 sm:w-20 sm:h-20 shrink-0 rounded-lg bg-[#f8f9fa] overflow-hidden relative border border-gray-150 cursor-pointer hover:opacity-90 transition-opacity"
                      title={`View ${group.title || item.title}`}
                    >
                      <ProductMedia
                        src={group.thumbnail || item.thumbnail}
                        alt={group.title || item.title}
                        mode="thumb"
                        className="w-full h-full object-cover"
                      />
                      {isGroupFree && (
                        <span className="absolute bottom-1 left-1 bg-emerald-600 text-white text-[8px] font-black uppercase px-1 py-0.2 rounded shadow-xs">
                          FREE
                        </span>
                      )}
                    </button>

                    {/* Details */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <a
                          href={`/product/${item.slug || item.id || item._id || ''}`}
                          onClick={(e) => {
                            e.preventDefault();
                            onClose();
                            onViewProduct?.(item);
                          }}
                          className="text-xs sm:text-sm font-bold text-gray-900 line-clamp-1 hover:underline cursor-pointer text-left"
                        >
                          {group.title || item.title}
                        </a>
                        
                        {/* Remove Group Button */}
                        <button
                          onClick={() => {
                            if (onRemoveGroup) {
                              onRemoveGroup(group);
                            } else {
                              const targetIdx = group.cart_indices[group.cart_indices.length - 1];
                              onRemoveItem(targetIdx);
                            }
                          }}
                          className="text-gray-400 hover:text-red-500 p-1 transition-colors cursor-pointer"
                          title="Remove item"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>

                      {/* Variant Size Badge */}
                      <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                        <span className="text-[10px] uppercase font-bold text-gray-500">
                          Size: <span className="text-gray-900 font-black">{group.selected_size || item.selected_size || 'Small 6"'}</span>
                        </span>
                        {group.offer_applied && (
                          <span className="text-[9px] bg-amber-100 text-amber-800 font-bold px-1.5 py-0.2 rounded">
                            {group.offer_applied}
                          </span>
                        )}
                      </div>
                      {(group.custom_text || item.custom_text) && (
                        <div className="text-[10px] font-semibold text-teal-800 mt-0.5 truncate">
                          Name(s): {group.custom_text || item.custom_text}
                        </div>
                      )}

                      {/* Pricing & Quantity modifier */}
                      <div className="flex items-center justify-between mt-3">
                        {/* Quantity Counter */}
                        <div className="flex items-center border border-gray-250 rounded-lg overflow-hidden bg-white">
                          <button
                            onClick={() => {
                              if (onDecreaseGroup) {
                                onDecreaseGroup(group);
                              } else {
                                const targetIdx = group.cart_indices[group.cart_indices.length - 1];
                                onRemoveItem(targetIdx);
                              }
                            }}
                            className="px-2 py-1 text-gray-600 hover:bg-gray-100 transition-colors cursor-pointer"
                            aria-label="Decrease quantity"
                          >
                            <Minus size={11} />
                          </button>
                          <span className="px-2 text-xs font-black text-gray-900 min-w-5 text-center">
                            {group.quantity}
                          </span>
                          <button
                            onClick={() => {
                              if (onIncreaseGroup) {
                                onIncreaseGroup(group);
                              }
                            }}
                            disabled={!onIncreaseGroup}
                            className="px-2 py-1 text-gray-600 hover:bg-gray-100 transition-colors cursor-pointer disabled:opacity-40"
                            aria-label="Increase quantity"
                          >
                            <Plus size={11} />
                          </button>
                        </div>

                        {/* Price Display */}
                        <div className="text-right">
                          <div className="text-xs sm:text-sm font-black text-gray-950">
                            {isGroupFree ? (
                              <span className="text-emerald-600 uppercase font-black">FREE</span>
                            ) : itemOffer.hasOfferApplied ? (
                              <span className="text-emerald-700">₹{itemOffer.offeredTotalPrice.toLocaleString('en-IN')}</span>
                            ) : (
                              <span>₹{group.total_final_price.toLocaleString('en-IN')}</span>
                            )}
                          </div>
                          {isGroupFree ? (
                            <span className="text-[10px] text-gray-400 line-through block">
                              ₹{(unitPrice * group.quantity).toLocaleString('en-IN')}
                            </span>
                          ) : itemOffer.hasOfferApplied ? (
                            <div className="flex items-center justify-end gap-1 mt-0.5">
                              <span className="text-[10px] text-gray-400 line-through">
                                ₹{group.total_final_price.toLocaleString('en-IN')}
                              </span>
                              <span className="text-[9px] font-bold text-emerald-700 bg-emerald-50 px-1 rounded">
                                {cartOffer.appliedCode}
                              </span>
                            </div>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* 5. Footer Total & Checkout Button */}
          {cart.length > 0 && (
            <div className="p-4 sm:p-5 border-t border-gray-150 bg-white space-y-3 z-10 shadow-lg">
              {/* Offer Strip */}
              {cartOffer.valid && cartOffer.discountAmount > 0 ? (
                <div className="flex items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-1.5">
                  <div className="flex items-center gap-1.5 min-w-0 text-[11px] font-bold text-emerald-800">
                    <Tag size={12} className="shrink-0 text-emerald-700" />
                    <span className="truncate">
                      <span className="font-mono font-black">{cartOffer.appliedCode}</span> applied · Save ₹{cartOffer.discountAmount.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAppliedCoupon(null)}
                    className="text-[10px] font-bold text-red-600 hover:text-red-700 cursor-pointer shrink-0"
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2 bg-gray-50 border border-dashed border-gray-300 rounded-xl px-3 py-1.5">
                  <span className="text-[10.5px] font-semibold text-gray-700 truncate">
                    Extra {availableOfferPercent}% off online · <span className="font-mono font-black text-gray-900">PREPAID15</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setAppliedCoupon('PREPAID15')}
                    className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-gray-950 text-white hover:bg-gray-800 cursor-pointer shrink-0"
                  >
                    Apply
                  </button>
                </div>
              )}

              {/* Exact Product Total Row */}
              <div className="flex items-baseline justify-between">
                <div>
                  <span className="text-xs text-gray-900 font-black block uppercase tracking-wider">Total</span>
                  <span className="text-[10px] text-gray-400">
                    {cartOffer.discountAmount > 0 ? 'Offered price applied (online payment)' : 'Delivery & discounts calculated at checkout'}
                  </span>
                </div>
                <div className="text-right">
                  {cartOffer.discountAmount > 0 && (
                    <span className="text-xs text-gray-400 line-through font-semibold block">
                      ₹{cartOffer.subtotal.toLocaleString('en-IN')}
                    </span>
                  )}
                  <span className={`text-xl sm:text-2xl font-display font-black ${cartOffer.discountAmount > 0 ? 'text-emerald-700' : 'text-gray-950'}`}>
                    ₹{displayTotal.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              {/* Checkout CTA */}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onProceedToCheckout();
                }}
                className="w-full py-3.5 rounded-xl bg-zinc-950 hover:bg-black text-white font-display font-black text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-md hover:shadow-xl transition-all cursor-pointer group"
              >
                <span>PROCEED TO CHECKOUT</span>
                <ArrowRight size={16} className="group-hover:translate-x-1 transition-transform" />
              </button>

              {/* Trust Badges */}
              <div className="flex items-center justify-center gap-3 pt-1 text-[10px] text-gray-500 font-medium select-none">
                <span className="flex items-center gap-1">
                  <ShieldCheck size={12} className="text-emerald-600" /> Razorpay Secured
                </span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <Truck size={12} className="text-zinc-600" /> Pan-India Express
                </span>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
};

