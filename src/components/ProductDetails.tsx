import React, { useState, useEffect, useRef } from 'react';
import type { Product, StoreSettings } from '../types';
import {
  ShoppingBag, ChevronLeft, ChevronRight, CreditCard,
  Plus, Minus, Maximize2, X, ZoomIn, ZoomOut,
  TicketPercent, Info, IndianRupee, ArrowLeftRight, Truck, Tag, Check, Copy, ArrowRight
} from 'lucide-react';
import { ProductCard } from './ProductCard';
import { ProductMedia } from './ProductMedia';
import { getPriceDisplay } from '../utils/price';
import { ProductRatingsReviews } from './ProductRatingsReviews';
import { CustomerReviews } from './CustomerReviews';
import {
  CHECKOUT_COUPON_OFFERS,
  getProductOfferSummary,
  useAppliedCouponCode
} from '../utils/coupons';

interface ProductDetailsProps {
  product: Product;
  allProducts?: Product[];
  wishlist?: Product[];
  token?: string | null;
  onAddToCart: (product: Product, quantity?: number) => void;
  onAddToWishlist: (product: Product) => void;
  onBuyNow: (product: Product, quantity?: number) => void;
  onViewDetails?: (product: Product) => void;
  onQuickAdd?: (product: Product) => void;
  onRefundClick?: () => void;
  onViewAllBestSellers?: () => void;
  isWishlisted?: boolean;
  storeSettings?: StoreSettings;
}

export const ProductDetails: React.FC<ProductDetailsProps> = ({
  product,
  allProducts = [],
  wishlist = [],
  token,
  onAddToCart,
  onAddToWishlist,
  onBuyNow,
  onViewDetails,
  onQuickAdd,
  onRefundClick,
  onViewAllBestSellers,
  storeSettings
}) => {
  const freeDeliveryThreshold = storeSettings?.delivery_charge_threshold ?? 999;
  const deliveryCharge = storeSettings?.delivery_charge ?? 70;
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const priceDisplay = getPriceDisplay(product);
  const basePrice = priceDisplay.sellingPrice || 89;
  const baseOriginalPrice = priceDisplay.originalPrice;
  
  const availableSizes: { name: string; price: number; originalPrice?: number | null }[] = React.useMemo(() => {
    const list: { name: string; price: number; originalPrice?: number | null }[] = [];

    // 1. Custom Sizes (Gated by product.allow_size_variants)
    const isCustomSizeEnabled = product.allow_size_variants !== false;
    if (isCustomSizeEnabled) {
      if (product.custom_size_1 && typeof product.custom_size_1 === 'string' && product.custom_size_1.trim()) {
        const p = product.custom_price_1 ?? (product.price_a5 ?? basePrice);
        list.push({ name: product.custom_size_1.trim(), price: p });
      }
      if (product.custom_size_2 && typeof product.custom_size_2 === 'string' && product.custom_size_2.trim()) {
        const p = product.custom_price_2 ?? (product.price_a4 ?? Math.round(basePrice * 1.6));
        list.push({ name: product.custom_size_2.trim(), price: p });
      }
      if (product.custom_size_3 && typeof product.custom_size_3 === 'string' && product.custom_size_3.trim()) {
        const p = product.custom_price_3 ?? (product.price_a3 ?? Math.round(basePrice * 2.8));
        list.push({ name: product.custom_size_3.trim(), price: p });
      }

      if (list.length === 0 && product.size_variants && Array.isArray(product.size_variants) && product.size_variants.length > 0) {
        const primaryDim = product.dimensions ? product.dimensions.trim() : '';
        if (primaryDim && !product.size_variants.some(sv => sv.name.trim().toLowerCase() === primaryDim.toLowerCase())) {
          list.push({ name: primaryDim, price: basePrice, originalPrice: baseOriginalPrice });
        }
        list.push(
          ...product.size_variants.map(sv => {
            const p1 = Number(sv.price || 0);
            const p2 = Number(sv.original_price || 0);
            if (p1 > 0 && p2 > 0) {
              const selling = Math.min(p1, p2);
              const original = Math.max(p1, p2);
              return { name: sv.name, price: selling, originalPrice: original > selling ? original : null };
            }
            return {
              name: sv.name,
              price: p1 > 0 ? p1 : p2,
              originalPrice: null
            };
          })
        );
      }
    }

    // 2. Standard Sizes (A5, A4, A3 - Independent of allow_size_variants)
    const isA5Enabled = product.enable_a5 === true || (product.enable_a5 !== false && product.enable_a5 != null && (product as any).enable_a5 !== 'false');
    const isA4Enabled = product.enable_a4 === true || (product.enable_a4 !== false && product.enable_a4 != null && (product as any).enable_a4 !== 'false');
    const isA3Enabled = product.enable_a3 === true || (product.enable_a3 !== false && product.enable_a3 != null && (product as any).enable_a3 !== 'false');

    if (isA5Enabled) {
      list.push({ name: 'Small 6"', price: product.price_a5 ?? basePrice });
    }
    if (isA4Enabled) {
      list.push({ name: 'Medium 10"', price: product.price_a4 ?? Math.round(basePrice * 1.6) });
    }
    if (isA3Enabled) {
      list.push({ name: 'Large 14"', price: product.price_a3 ?? Math.round(basePrice * 2.8) });
    }

    return list;
  }, [product, basePrice, baseOriginalPrice]);

  const [selectedSize, setSelectedSize] = useState<{ name: string; price: number; originalPrice?: number | null } | null>(
    availableSizes.length > 0 ? availableSizes[0] : null
  );

  const REQUIRED_PHOTOS = 1;
  const [customPhotos, setCustomPhotos] = useState<(string | null)[]>(Array(REQUIRED_PHOTOS).fill(null));
  const [photoError, setPhotoError] = useState<string | null>(null);
  const requiresCustomText =
    product.allow_custom_text === true ||
    (product.allow_custom_text !== false && (
      /custom\s+names?/i.test(product.title || '') ||
      /custom-names?/i.test(product.slug || '')
    ));
  const [customText, setCustomText] = useState('');
  const [customTextError, setCustomTextError] = useState<string | null>(null);
  const [openAccordion, setOpenAccordion] = useState<number | null>(0);
  const [showOffersModal, setShowOffersModal] = useState(false);
  const [expandedOfferCode, setExpandedOfferCode] = useState<string | null>(null);
  const [appliedCouponCode, setAppliedCouponCode] = useAppliedCouponCode();

  const handleApplyTicketCoupon = (code: string) => {
    setAppliedCouponCode(code);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
  };
  const actionButtonsRef = useRef<HTMLDivElement>(null);
  const [showMobileStickyBar, setShowMobileStickyBar] = useState(false);

  // Monitor when main action buttons scroll above or out of viewport on mobile
  useEffect(() => {
    const handleScroll = () => {
      if (!actionButtonsRef.current) return;
      const rect = actionButtonsRef.current.getBoundingClientRect();
      // Show sticky bar once user scrolls past the main buy buttons
      setShowMobileStickyBar(rect.bottom < 50);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Reset state when active product changes
  useEffect(() => {
    setActiveImageIndex(0);
    setQuantity(1);
    setCustomPhotos(Array(REQUIRED_PHOTOS).fill(null));
    setPhotoError(null);
    setOpenAccordion(0);

    if (availableSizes.length > 0) {
      setSelectedSize(availableSizes[0]);
    } else {
      setSelectedSize(null);
    }
    setCustomText('');
    setCustomTextError(null);
  }, [product, availableSizes]);

  const unitPrice = selectedSize ? selectedSize.price : basePrice;
  const MAX_CUSTOM_NAMES = 10;
  const parsedCustomNames = React.useMemo(
    () =>
      customText
        .split(/[,\n]+/)
        .map((n) => n.trim())
        .filter(Boolean),
    [customText]
  );
  const nameMultiplier = requiresCustomText && parsedCustomNames.length > 0 ? parsedCustomNames.length : 1;
  const effectiveItemPrice = unitPrice * nameMultiplier;
  const totalPrice = effectiveItemPrice * quantity;
  const perNameActualPrice =
    selectedSize?.originalPrice && selectedSize.originalPrice > unitPrice
      ? selectedSize.originalPrice
      : (baseOriginalPrice > unitPrice ? baseOriginalPrice : 0);
  const displayActualPrice = perNameActualPrice > 0 ? perNameActualPrice * nameMultiplier : 0;
  const hasDiscount = Boolean(displayActualPrice && effectiveItemPrice < displayActualPrice);
  const baseOfferSummary = getProductOfferSummary(unitPrice, product.offer_price, basePrice);
  const offerSummary = React.useMemo(() => {
    if (nameMultiplier === 1) return baseOfferSummary;
    return {
      ...baseOfferSummary,
      lowAsPrice: baseOfferSummary.lowAsPrice * nameMultiplier,
      savingsAmount: baseOfferSummary.savingsAmount * nameMultiplier
    };
  }, [baseOfferSummary, nameMultiplier]);

  // ── Offer-aware button price ──────────────────────────────────────────────
  // Apply the same Buy-X-Get-Y-Free formula as the cart, directly on quantity
  // so the "Add to Cart" button always shows the correct amount the user pays.
  const offerAdjustedPrice = React.useMemo(() => {
    if (!product.show_best_value_packs) return totalPrice;

    const p1Buy = product.best_value_pack_1_buy ?? 1;
    const p1Get = product.best_value_pack_1_get ?? 2;
    const p2Buy = product.best_value_pack_2_buy ?? 2;
    const p2Get = product.best_value_pack_2_get ?? 4;
    const p3Buy = product.best_value_pack_3_buy ?? 3;
    const p3Get = product.best_value_pack_3_get ?? 9;

    // Sort packs largest-first (same order as calculateCartItems)
    const packs = [
      { buy: p1Buy, get: p1Get, total: p1Buy + p1Get },
      { buy: p2Buy, get: p2Get, total: p2Buy + p2Get },
      { buy: p3Buy, get: p3Get, total: p3Buy + p3Get },
    ]
      .filter(p => p.buy > 0 && p.get > 0)
      .sort((a, b) => b.total - a.total);

    let remaining = quantity;
    let paidCount = 0;

    // 1. Full packs
    for (const pack of packs) {
      while (remaining >= pack.total) {
        paidCount  += pack.buy;    // pay for "buy" items
        remaining  -= pack.total;  // consumed a full pack group
      }
    }

    // 2. Leftover items (didn't fill a complete pack group) are always paid at regular price
    paidCount += remaining;

    return paidCount * effectiveItemPrice;
  }, [quantity, effectiveItemPrice, product, totalPrice]);

  const isOfferApplied = Boolean(
    appliedCouponCode &&
    CHECKOUT_COUPON_OFFERS.some((o) => o.code === appliedCouponCode.trim().toUpperCase())
  );
  const buttonDisplayPrice =
    isOfferApplied && offerSummary.savingsAmount > 0 && totalPrice > 0
      ? Math.max(0, offerAdjustedPrice - Math.round((offerAdjustedPrice / totalPrice) * offerSummary.savingsAmount * quantity))
      : offerAdjustedPrice;

  // Gallery array (images + uploaded product videos)
  const baseGallery = product.gallery && product.gallery.length > 0 ? product.gallery : (product.thumbnail ? [product.thumbnail] : []);
  const gallery = React.useMemo(() => {
    const extraVideos = (product.videos || []).filter((v) => v && !baseGallery.includes(v));
    const merged = [...baseGallery, ...extraVideos];
    return merged.length > 0 ? merged : [''];
  }, [baseGallery, product.videos]);

  // Fullscreen / Maximize Modal State
  const [isMaximized, setIsMaximized] = useState(false);
  const [isZoomedIn, setIsZoomedIn] = useState(false);

  // Reset zoom whenever image changes
  useEffect(() => {
    setIsZoomedIn(false);
  }, [activeImageIndex]);

  // Handle escape key, arrow keys, and background scroll locking for maximize lightbox
  useEffect(() => {
    if (!isMaximized) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMaximized(false);
        setIsZoomedIn(false);
      } else if (e.key === 'ArrowLeft') {
        setActiveImageIndex((prev) => (prev === 0 ? gallery.length - 1 : prev - 1));
      } else if (e.key === 'ArrowRight') {
        setActiveImageIndex((prev) => (prev === gallery.length - 1 ? 0 : prev + 1));
      }
    };

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMaximized, gallery.length]);

  const handlePrevImage = (e: React.MouseEvent) => {
    e.stopPropagation();
    setActiveImageIndex((prev) => (prev === 0 ? gallery.length - 1 : prev - 1));
  };

  const handleNextImage = (e: React.MouseEvent) => {
    e.stopPropagation();
    setActiveImageIndex((prev) => (prev === gallery.length - 1 ? 0 : prev + 1));
  };

  const handlePhotoFileChange = (index: number) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoError(null);
    const reader = new FileReader();
    reader.onload = () => {
      setCustomPhotos(prev => {
        const next = [...prev];
        next[index] = reader.result as string;
        return next;
      });
    };
    reader.onerror = () => {
      setPhotoError('Failed to read image. Please try another photo.');
    };
    reader.readAsDataURL(file);
  };

  const handleRemovePhoto = (index: number) => {
    setCustomPhotos(prev => {
      const next = [...prev];
      next[index] = null;
      return next;
    });
  };

  const uploadedCount = customPhotos.filter(Boolean).length;

  const getCustomizedProduct = (): Product => {
    const uploadedList = customPhotos.filter((p): p is string => Boolean(p));
    const photoValue = uploadedList.length === 1 ? uploadedList[0] : (uploadedList.length > 1 ? JSON.stringify(uploadedList) : undefined);
    const formattedNames = parsedCustomNames.join(', ');
    return {
      ...product,
      price: effectiveItemPrice,
      discount_price: null,
      selected_size: selectedSize ? selectedSize.name : undefined,
      custom_photo: photoValue,
      custom_text: formattedNames || undefined
    };
  };

  const validateAndExecute = (action: (p: Product, qty?: number) => void) => {
    if (product.allow_photo_upload && uploadedCount < REQUIRED_PHOTOS) {
      setPhotoError('⚠️ Please upload your reference image or design before proceeding.');
      return;
    }
    if (requiresCustomText && parsedCustomNames.length === 0) {
      setCustomTextError('Please enter at least 1 name to print before proceeding.');
      return;
    }
    if (requiresCustomText && parsedCustomNames.length > MAX_CUSTOM_NAMES) {
      setCustomTextError(`You can add up to ${MAX_CUSTOM_NAMES} names at once.`);
      return;
    }
    setPhotoError(null);
    setCustomTextError(null);
    const itemToAdd = getCustomizedProduct();
    action(itemToAdd, quantity);
  };

  // Best Sellers grid (at least 6 products)
  const bestSellerProducts = React.useMemo(() => {
    const seen = new Set<string>();
    const result: Product[] = [];
    const addUnique = (p: Product) => {
      const key = String(p.id || p._id || p.slug || p.title);
      if (!seen.has(key)) {
        seen.add(key);
        result.push(p);
      }
    };
    const markedBest = allProducts.filter((p) => Boolean(p.best_seller));
    markedBest.forEach(addUnique);
    if (result.length < 6) {
      allProducts.forEach((p) => {
        if (result.length < 6) addUnique(p);
      });
    }
    return result.slice(0, 6);
  }, [allProducts]);

  // Top Products (show all products till the end)
  const topProducts = React.useMemo(() => {
    const score = (p: Product) =>
      (p.best_seller ? 4 : 0) + (p.featured ? 2 : 0) + (p.new_arrival ? 1 : 0);
    return [...allProducts].sort((a, b) => score(b) - score(a));
  }, [allProducts]);

  const wishlistIdSet = React.useMemo(() => {
    return new Set(wishlist.map((w) => String(w.id || w._id || w.slug || '')));
  }, [wishlist]);

  const isProdWishlisted = (p: Product) =>
    wishlistIdSet.has(String(p.id || p._id || p.slug || ''));

  const accordions = [
    {
      title: 'Product Details',
      content: (
        <div className="space-y-2 text-xs text-gray-650 leading-relaxed font-medium">
          <p>• <strong className="text-gray-900">Build Material:</strong> Industrial-grade Matte PLA+ &amp; PETG with 0.12mm high-detail layering.</p>
          <p>• <strong className="text-gray-900">3D Print Precision:</strong> 0.12mm High-Detail Layering for sharp edges and smooth top faces.</p>
          <p>• <strong className="text-gray-900">Mounting & Base:</strong> Pre-applied 3M heavy-duty wall adhesive or weighted desk stand.</p>
          <p>• <strong className="text-gray-900">Packaging:</strong> Shipped inside custom foam-cushioned rigid corrugated boxes.</p>
        </div>
      )
    },
    {
      title: 'Shipping Policy',
      content: (
        <div className="space-y-2 text-xs text-gray-650 leading-relaxed font-medium">
          <p>• <strong className="text-gray-900">Dispatch:</strong> Orders are queued, printed, and dispatched within 24-48 business hours.</p>
          <p>• <strong className="text-gray-900">Delivery:</strong> 3-5 business days across India via express courier partners.</p>
          <p>• <strong className="text-gray-900">Free Delivery:</strong> Complimentary shipping on orders above ₹999.</p>
          <p>• <strong className="text-gray-900">Replacement Guarantee:</strong> Easy replacement within 5 business days for any transit damage.</p>
        </div>
      )
    }
  ];

  return (
    <div className="w-full bg-white text-gray-955 pb-12 flex flex-col gap-10 animate-in fade-in duration-300">
      
      {/* 1. Main Product Section */}
      <div className="flex flex-col md:flex-row gap-6 md:gap-10">
        
        {/* Left: Product Image Display with Thumbnail Previews Below */}
        <div className="md:w-1/2 flex flex-col gap-3 items-center">
          {/* Main Large Display Box (1:1 Square) */}
          <div 
            onClick={() => setIsMaximized(true)}
            className="relative w-full aspect-square bg-[#f8f9fa] border-0 rounded-none overflow-hidden flex items-center justify-center group cursor-zoom-in"
            title="Click to maximize image"
          >
            <ProductMedia
              src={gallery[activeImageIndex]}
              alt={product.title}
              mode="player"
              className="w-full h-full object-cover transition-all duration-300 rounded-none group-hover:scale-[1.01] block"
            />

              {/* Maximize Button (Over Image Bottom-Left Corner, Transparent Glass Style) */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsMaximized(true);
                }}
                className="absolute bottom-2.5 left-2.5 p-2 bg-black/40 hover:bg-black/75 text-white backdrop-blur-md border border-white/25 rounded-none transition-all flex items-center justify-center opacity-85 hover:opacity-100 cursor-pointer z-10 shadow-sm"
                title="Maximize image"
                aria-label="Maximize image"
              >
                <Maximize2 size={16} strokeWidth={2.2} />
              </button>

              {/* Slider Arrows if gallery > 1 (Transparent Glass Effect over Image) */}
              {gallery.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={handlePrevImage}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 p-2 bg-black/35 hover:bg-black/70 text-white backdrop-blur-md border border-white/20 transition-all rounded-none cursor-pointer z-10 opacity-70 group-hover:opacity-100 shadow-sm"
                    title="Previous image"
                  >
                    <ChevronLeft size={18} strokeWidth={2.5} />
                  </button>
                  <button
                    type="button"
                    onClick={handleNextImage}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-2 bg-black/35 hover:bg-black/70 text-white backdrop-blur-md border border-white/20 transition-all rounded-none cursor-pointer z-10 opacity-70 group-hover:opacity-100 shadow-sm"
                    title="Next image"
                  >
                    <ChevronRight size={18} strokeWidth={2.5} />
                  </button>
                </>
              )}
          </div>

          {/* Image Previews Strip BELOW Main Image - CENTERED */}
          {gallery.length > 1 && (
            <div className="flex items-center justify-center gap-2.5 overflow-x-auto pb-1 no-scrollbar w-full">
              {gallery.map((img, idx) => (
                <button
                  key={idx}
                  onClick={() => setActiveImageIndex(idx)}
                  className={`w-16 h-16 rounded-none border-2 overflow-hidden bg-[#f8f9fa] shrink-0 transition-all cursor-pointer ${
                    activeImageIndex === idx ? 'border-[#041E42] shadow-sm' : 'border-gray-200 opacity-70 hover:opacity-100'
                  }`}
                >
                  <ProductMedia src={img} alt="" mode="thumb" className="w-full h-full object-cover rounded-none" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Product Options & Details */}
        <div className="md:w-1/2 flex flex-col text-left justify-between">
          <div>
            {/* Title */}
            <h1 className="text-xl sm:text-2xl md:text-3xl font-display font-black text-gray-950 mb-3 leading-tight">
              {product.title}
            </h1>

            {/* Pricing Section */}
            <div className="mb-3 flex items-baseline gap-2.5 flex-wrap select-none">
              <span className="text-2xl sm:text-3xl font-display font-black text-gray-950">
                ₹{effectiveItemPrice.toLocaleString('en-IN')}
              </span>
              {hasDiscount && (
                <>
                  <span className="text-sm line-through text-gray-400 font-normal">
                    ₹{displayActualPrice.toLocaleString('en-IN')}
                  </span>
                  <span className="text-xs font-extrabold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                    {Math.round(((displayActualPrice - effectiveItemPrice) / displayActualPrice) * 100)}% OFF
                  </span>
                </>
              )}
              {requiresCustomText && parsedCustomNames.length > 1 && (
                <span className="text-[11px] font-bold text-slate-600">
                  ({parsedCustomNames.length} names × ₹{unitPrice.toLocaleString('en-IN')})
                </span>
              )}
            </div>

            {/* Green Dashed Offer Banner */}
            <button
              type="button"
              onClick={() => setShowOffersModal(true)}
              className="w-full rounded-full border border-dashed border-emerald-700 bg-emerald-50/40 hover:bg-emerald-50 px-4 py-2 flex items-center justify-between text-emerald-800 transition-colors cursor-pointer mb-2"
            >
              <span className="flex items-center gap-2 text-xs sm:text-sm font-semibold">
                <TicketPercent size={16} className="shrink-0 text-emerald-700" />
                <span>
                  Get this as low as ₹{offerSummary.lowAsPrice.toLocaleString('en-IN')}
                </span>
              </span>
              <ChevronRight size={16} className="shrink-0 text-emerald-700" />
            </button>

            {/* Tax Inclusive Note */}
            <div className="flex items-center gap-1.5 text-[11px] text-gray-500 mb-4 select-none">
              <Info size={13} className="shrink-0 text-gray-500" />
              <span>Final Price inclusive of all taxes</span>
            </div>

            {/* 3-Icon COD / Return / Delivery Card */}
            <div className="flash-sweep-card rounded-2xl overflow-hidden bg-[#f5f6f7] border border-gray-200/70 mb-5 select-none">
              <div className="grid grid-cols-3 gap-2 px-3 py-4 text-center">
                <div className="flex flex-col items-center gap-1.5">
                  <div className="w-9 h-9 rounded-full bg-white shadow-2xs flex items-center justify-center text-gray-700">
                    <IndianRupee size={15} />
                  </div>
                  <span className="text-[11px] font-semibold text-gray-800 leading-tight">
                    {product.disable_cod ? 'Prepaid Only' : 'Cash on Delivery'}
                  </span>
                </div>

                <div className="flex flex-col items-center gap-1.5">
                  <div className="w-9 h-9 rounded-full bg-white shadow-2xs flex items-center justify-center text-gray-700">
                    <ArrowLeftRight size={15} />
                  </div>
                  <a
                    href="/?page=refund"
                    onClick={(e) => {
                      if (onRefundClick) {
                        e.preventDefault();
                        onRefundClick();
                      } else {
                        e.preventDefault();
                        setOpenAccordion(1);
                      }
                    }}
                    className="relative z-20 text-[11px] font-semibold text-gray-800 underline underline-offset-2 hover:text-black cursor-pointer leading-tight"
                  >
                    Easy 5 days replacement
                  </a>
                </div>

                <div className="flex flex-col items-center gap-1.5">
                  <div className="w-9 h-9 rounded-full bg-white shadow-2xs flex items-center justify-center text-gray-700">
                    <Truck size={15} />
                  </div>
                  <div className="flex flex-col items-center leading-tight">
                    <span className="text-[11px] font-semibold text-gray-800">
                      {freeDeliveryThreshold > 0
                        ? `Free Delivery on ₹${freeDeliveryThreshold.toLocaleString('en-IN')}+`
                        : 'Free Delivery'}
                    </span>
                    {freeDeliveryThreshold > 0 && deliveryCharge > 0 && (
                      <span className="text-[9.5px] font-medium text-gray-500 mt-0.5">
                        ₹{deliveryCharge.toLocaleString('en-IN')} below ₹{freeDeliveryThreshold.toLocaleString('en-IN')}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <div className="bg-[#e5e7eb] py-2 px-3 text-center">
                <span className="text-[11px] sm:text-xs font-semibold text-gray-800">
                  Get it delivered in {product.delivery_days && product.delivery_days.trim() ? product.delivery_days.trim() : '5-7 days'}
                </span>
              </div>
            </div>

            {/* Rounded Pill Size Selector */}
            {(availableSizes.length > 0 || product.dimensions) && (
              <div className="mb-5">
                <label className="text-xs sm:text-sm font-bold text-gray-900 block mb-2.5">
                  Size
                </label>
                {availableSizes.length > 1 ? (
                  <div className="flex items-center gap-2.5 flex-wrap">
                    {availableSizes.map((s, idx) => {
                      const isSelected = selectedSize?.name === s.name;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setSelectedSize(s)}
                          className={`px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold border transition-all cursor-pointer flex items-center gap-1.5 ${
                            isSelected
                              ? 'bg-gray-950 text-white border-gray-950 shadow-xs'
                              : 'bg-white text-gray-800 border-gray-300 hover:border-gray-500 hover:bg-gray-50'
                          }`}
                        >
                          <span>{s.name}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="w-full px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold border border-gray-400 bg-white text-gray-900 text-center">
                    {availableSizes[0]?.name || product.dimensions}
                  </div>
                )}
              </div>
            )}

            {/* Custom Name / Text Input Section */}
            {requiresCustomText && (
              <div className="mb-5 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 sm:p-4">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <label htmlFor="custom-print-names-input" className="text-xs sm:text-sm font-bold text-gray-900">
                    Name(s) to Print <span className="text-red-500">*</span>
                  </label>
                  <span className={`text-[10px] font-bold ${parsedCustomNames.length > MAX_CUSTOM_NAMES ? 'text-red-600' : 'text-gray-500'}`}>
                    {parsedCustomNames.length > 0
                      ? `${parsedCustomNames.length}/${MAX_CUSTOM_NAMES} ${parsedCustomNames.length === 1 ? 'name' : 'names'}`
                      : `Up to ${MAX_CUSTOM_NAMES} · ₹${unitPrice.toLocaleString('en-IN')}/name`}
                  </span>
                </div>
                <textarea
                  id="custom-print-names-input"
                  rows={2}
                  maxLength={300}
                  value={customText}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCustomText(val);
                    const count = val.split(/[,\n]+/).map((n) => n.trim()).filter(Boolean).length;
                    if (count > MAX_CUSTOM_NAMES) {
                      setCustomTextError(`You can add up to ${MAX_CUSTOM_NAMES} names at once.`);
                    } else if (customTextError) {
                      setCustomTextError(null);
                    }
                  }}
                  placeholder="Enter name(s) separated by commas, e.g. Diana, Mateo, Lucas"
                  className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-xs sm:text-sm font-medium text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 transition-all resize-none ${
                    customTextError
                      ? 'border-red-400 focus:ring-red-200'
                      : 'border-gray-300 focus:border-gray-900 focus:ring-gray-200'
                  }`}
                />
                {customTextError ? (
                  <p className="mt-1.5 text-[11px] font-semibold text-red-600">{customTextError}</p>
                ) : (
                  <p className="mt-1.5 text-[10.5px] text-gray-500">
                    {parsedCustomNames.length > 0
                      ? `${parsedCustomNames.length} ${parsedCustomNames.length === 1 ? 'name' : 'names'} × ₹${unitPrice.toLocaleString('en-IN')} = ₹${effectiveItemPrice.toLocaleString('en-IN')} (price applies per name)`
                      : `Price is ₹${unitPrice.toLocaleString('en-IN')} per name. Separate multiple names with commas (max ${MAX_CUSTOM_NAMES}).`}
                  </p>
                )}
              </div>
            )}

            {/* Custom Design / Image Upload Section (Custom 3D Prints) */}
            {Boolean(product.allow_photo_upload) && (
              <div className="mb-5 rounded-2xl overflow-hidden border border-blue-100 bg-gradient-to-b from-blue-50/60 to-white">
                <div className="flex items-center justify-between px-4 pt-3.5 pb-2.5 border-b border-blue-100">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[11px] font-black uppercase tracking-wide text-slate-800 flex items-center gap-1.5">
                      📸 Upload Your Custom Image / Design *
                    </span>
                    <span className="text-[9.5px] text-slate-500 font-medium">
                      Upload your logo, sketch, or photo for custom 3D printing
                    </span>
                  </div>
                  <span className={`text-[9px] font-black px-2.5 py-1 rounded-full border shrink-0 ${
                    uploadedCount >= REQUIRED_PHOTOS
                      ? 'bg-green-100 text-green-700 border-green-200'
                      : 'bg-blue-100 text-blue-700 border-blue-200'
                  }`}>
                    {uploadedCount >= REQUIRED_PHOTOS ? '✅ Uploaded' : 'Required'}
                  </span>
                </div>

                <div className="p-3">
                  {customPhotos[0] ? (
                    <div className="relative w-full h-44 bg-slate-900 rounded-xl overflow-hidden border-2 border-green-400 shadow-xs flex items-center justify-center group">
                      <img
                        src={customPhotos[0]}
                        alt="Uploaded custom 3D print reference"
                        className="max-h-full max-w-full object-contain"
                      />
                      <div className="absolute top-2 right-2 flex items-center gap-1.5">
                        <label className="cursor-pointer bg-white/95 text-slate-900 text-[10px] font-bold px-2.5 py-1 rounded-lg shadow hover:bg-white transition">
                          Change
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handlePhotoFileChange(0)}
                            className="hidden"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => handleRemovePhoto(0)}
                          className="bg-red-600 text-white text-[10px] font-bold px-2.5 py-1 rounded-lg shadow hover:bg-red-700 transition cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ) : (
                    <label className={`w-full py-6 px-4 flex flex-col items-center justify-center border-2 border-dashed rounded-xl cursor-pointer transition-all select-none ${
                      photoError ? 'border-red-400 bg-red-50 hover:border-red-500' : 'border-slate-300 bg-white hover:border-blue-400 hover:bg-blue-50/50'
                    }`}>
                      <span className="text-2xl leading-none mb-1.5">📸</span>
                      <span className="text-xs font-bold text-slate-800">Click to Upload Image / Logo</span>
                      <span className="text-[10px] text-slate-500 mt-0.5">Supports JPG, PNG, WEBP, SVG</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoFileChange(0)}
                        className="hidden"
                      />
                    </label>
                  )}

                  {photoError && (
                    <p className="mt-2 text-[10px] font-bold text-red-600 flex items-center gap-1">
                      {photoError}
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Quantity Selector */}
            <div className="mb-5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-gray-500 block mb-2">
                Quantity
              </label>
              <div className="inline-flex items-center border border-gray-250 rounded-xl bg-white p-1">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-600 hover:bg-gray-100 transition-colors"
                >
                  <Minus size={14} />
                </button>
                <span className="w-10 text-center text-xs font-bold text-gray-900 select-none">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => q + 1)}
                  className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-600 hover:bg-gray-100 transition-colors"
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>

            {/* Main Action Buttons */}
            <div ref={actionButtonsRef} className="flex flex-col gap-3 mb-6">
              {/* ADD TO CART - Price Button */}
              <button
                type="button"
                onClick={() => validateAndExecute(onAddToCart)}
                disabled={product.stock <= 0}
                className={`w-full py-3.5 px-6 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center justify-between border cursor-pointer ${
                  product.stock > 0 
                    ? 'border-gray-900 text-gray-955 bg-white hover:bg-gray-50 shadow-xs' 
                    : 'border-gray-200 text-gray-400 bg-gray-50 cursor-not-allowed'
                }`}
              >
                <div className="flex items-center gap-2">
                  <ShoppingBag size={16} />
                  <span>Add To Cart</span>
                </div>
                <div className="flex flex-col items-end leading-tight">
                  {buttonDisplayPrice < totalPrice && (
                    <span className="text-[9px] font-semibold text-slate-400 line-through">
                      ₹{totalPrice.toLocaleString('en-IN')}
                    </span>
                  )}
                  <span className={`font-extrabold ${buttonDisplayPrice < totalPrice ? 'text-green-600' : ''}`}>
                    ₹{buttonDisplayPrice.toLocaleString('en-IN')}
                  </span>
                </div>
              </button>

              {/* BUY NOW Button */}
              <button
                type="button"
                onClick={() => validateAndExecute(onBuyNow)}
                disabled={product.stock <= 0}
                className={`w-full py-3.5 px-6 rounded-xl text-xs font-black uppercase tracking-wider text-white shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer ${
                  product.stock > 0 ? 'flash-sweep-cta bg-[#041E42] hover:bg-[#082a56]' : 'bg-gray-300 cursor-not-allowed'
                }`}
              >
                <CreditCard size={16} className="relative z-10" />
                <span className="relative z-10">Buy Now</span>
              </button>
            </div>

            {/* Accordion Dropdowns matching uploaded image media_1790507088508.png */}
            <div className="border-t border-gray-200 divide-y divide-gray-200 mb-6">
              {accordions.map((item, idx) => {
                const isOpen = openAccordion === idx;
                return (
                  <div key={idx} className="py-3">
                    <button
                      type="button"
                      onClick={() => setOpenAccordion(isOpen ? null : idx)}
                      className="w-full flex items-center justify-between text-left text-xs sm:text-sm font-semibold text-gray-900 hover:text-black transition-colors cursor-pointer"
                    >
                      <span>{item.title}</span>
                      <span className="text-base font-bold text-gray-700 ml-2">
                        {isOpen ? '−' : '+'}
                      </span>
                    </button>
                    {isOpen && (
                      <div className="pt-3 pb-1 animate-in fade-in duration-200">
                        {item.content}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* 2. Product Ratings & Reviews (Verified Buyers Only) */}
      <ProductRatingsReviews
        productId={String(product.id || product._id || product.slug)}
        token={token}
      />

      {/* 3. Customer Feedback Carousel */}
      <div className="-mx-4 sm:-mx-6 lg:-mx-8">
        <CustomerReviews />
      </div>

      {/* 4. Best Sellers Product Grid (At least 6 products + View All below) */}
      {bestSellerProducts.length > 0 && (
        <section className="border-t border-gray-100 pt-10 text-left select-none">
          <div className="mb-5 pb-2 border-b border-gray-150">
            <span className="inline-block text-[10px] font-black uppercase tracking-widest text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded-full mb-1.5">
              MOST LOVED
            </span>
            <h3 className="text-xl sm:text-2xl font-display font-black text-gray-950 uppercase tracking-tight">
              Best Sellers
            </h3>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 sm:gap-5 items-stretch">
            {bestSellerProducts.map((bsProd) => (
              <div key={bsProd.id || bsProd._id || bsProd.slug} className="h-full">
                <ProductCard
                  product={bsProd}
                  onAddToCart={onAddToCart}
                  onBuyNow={onBuyNow}
                  onAddToWishlist={onAddToWishlist}
                  onViewDetails={onViewDetails}
                  onQuickAdd={onQuickAdd}
                  isWishlisted={isProdWishlisted(bsProd)}
                  showQuickAdd={true}
                />
              </div>
            ))}
          </div>

          <div className="mt-7 flex justify-center">
            <button
              type="button"
              onClick={() => onViewAllBestSellers?.()}
              className="px-7 py-3 rounded-xl bg-black hover:bg-gray-800 text-white text-xs font-black uppercase tracking-wider inline-flex items-center gap-2 shadow-sm transition-colors cursor-pointer"
            >
              <span>View All</span>
              <ArrowRight size={15} />
            </button>
          </div>
        </section>
      )}

      {/* 5. Top Products (All products till the end) */}
      {topProducts.length > 0 && (
        <section className="border-t border-gray-100 pt-10 text-left select-none">
          <div className="mb-5 pb-2 border-b border-gray-150 flex items-end justify-between gap-3">
            <h3 className="text-xl sm:text-2xl font-display font-black text-gray-950 uppercase tracking-tight">
              Top Products
            </h3>
            <span className="text-xs font-bold text-gray-500">
              {topProducts.length} Products
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-6 items-stretch">
            {topProducts.map((topProd) => (
              <div key={topProd.id || topProd._id || topProd.slug} className="h-full">
                <ProductCard
                  product={topProd}
                  onAddToCart={onAddToCart}
                  onBuyNow={onBuyNow}
                  onAddToWishlist={onAddToWishlist}
                  onViewDetails={onViewDetails}
                  onQuickAdd={onQuickAdd}
                  isWishlisted={isProdWishlisted(topProd)}
                  showQuickAdd={true}
                />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* OFFERS & COUPONS Ticket-Box Modal / Bottom Sheet */}
      {showOffersModal && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200"
          onClick={() => setShowOffersModal(false)}
        >
          <div
            className="w-full sm:max-w-xl bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden animate-in slide-in-from-bottom-6 duration-200 text-left"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between px-5 pt-5 pb-3 border-b border-gray-100">
              <div>
                <h2 className="text-base sm:text-lg font-display font-black uppercase tracking-wide text-gray-950">
                  OFFERS &amp; COUPONS
                </h2>
                <div className="w-7 h-0.5 bg-gray-900 mt-1" />
              </div>
              <button
                type="button"
                onClick={() => setShowOffersModal(false)}
                className="p-1.5 rounded-full text-gray-500 hover:text-gray-900 hover:bg-gray-100 transition-colors cursor-pointer"
                aria-label="Close offers modal"
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="px-5 py-4 max-h-[75vh] overflow-y-auto flex flex-col gap-3.5 bg-gray-50/70">
              <div className="flex items-center justify-between">
                <h3 className="text-xs sm:text-sm font-extrabold text-gray-900">
                  Checkout Offers
                </h3>
                {appliedCouponCode && (
                  <span className="text-[10px] font-black uppercase tracking-wider text-emerald-800 bg-emerald-100 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                    Active: {appliedCouponCode}
                  </span>
                )}
              </div>

              {CHECKOUT_COUPON_OFFERS.map((offer) => {
                const isApplied = appliedCouponCode === offer.code;
                const isExpanded = expandedOfferCode === offer.code;
                const isOnlineOffer = offer.code === 'PREPAID15';
                const displayPercent = isOnlineOffer ? offerSummary.discountPercent : offer.discountPercent;
                const displayDiscountLabel = `${displayPercent}% OFF`;
                const displayTitle = isOnlineOffer
                  ? `Pay Online | Extra ${displayPercent}% off`
                  : offer.title;
                const displayDescription = isOnlineOffer
                  ? `Pay online via UPI, Card, or NetBanking with code ${offer.code} to get it at ₹${offerSummary.lowAsPrice.toLocaleString('en-IN')} on ₹${unitPrice.toLocaleString('en-IN')} (${displayPercent}% off · Save ₹${offerSummary.savingsAmount.toLocaleString('en-IN')}) plus ₹0 COD fee.`
                  : offer.description;
                const stubGradient =
                  offer.accentTheme === 'emerald'
                    ? 'from-emerald-700 to-teal-800'
                    : 'from-[#041E42] to-slate-800';

                return (
                  <div
                    key={offer.code}
                    className="relative flex items-stretch rounded-2xl bg-white border border-gray-200 shadow-xs hover:shadow-md transition-shadow overflow-visible"
                  >
                    {/* Left Ticket Stub */}
                    <div
                      className={`w-24 sm:w-28 shrink-0 rounded-l-2xl bg-gradient-to-br ${stubGradient} text-white flex flex-col items-center justify-center px-2 py-4 relative text-center`}
                    >
                      <span className="absolute -left-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-gray-50 border-r border-gray-200" />
                      <span className="text-[9px] font-black tracking-widest uppercase bg-white/15 px-2 py-0.5 rounded-full mb-1">
                        {offer.stubBadge}
                      </span>
                      <span className="text-sm sm:text-base font-display font-black leading-none">
                        {displayDiscountLabel}
                      </span>
                    </div>

                    {/* Vertical Perforated Tear Seam with Punch Notches */}
                    <div className="relative w-0 border-l-2 border-dashed border-gray-300 my-2.5 shrink-0">
                      <span className="absolute -top-4 -left-2.5 w-4 h-4 rounded-full bg-gray-50 border-b border-gray-200" />
                      <span className="absolute -bottom-4 -left-2.5 w-4 h-4 rounded-full bg-gray-50 border-t border-gray-200" />
                    </div>

                    {/* Right Ticket Content + Coupon Strip */}
                    <div className="flex-1 px-4 py-3.5 flex flex-col justify-between gap-2 relative min-w-0">
                      <span className="absolute -right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-gray-50 border-l border-gray-200" />

                      <div className="flex items-start gap-2">
                        <Tag size={15} className="shrink-0 mt-0.5 text-gray-700" />
                        <div className="min-w-0">
                          <span className="text-xs sm:text-sm font-bold text-gray-900 leading-snug block">
                            {displayTitle}
                          </span>
                          {isOnlineOffer && offerSummary.savingsAmount > 0 && (
                            <span className="text-[11px] font-semibold text-emerald-700 block mt-0.5">
                              Get at ₹{offerSummary.lowAsPrice.toLocaleString('en-IN')} on ₹{unitPrice.toLocaleString('en-IN')} · Save ₹{offerSummary.savingsAmount.toLocaleString('en-IN')}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Coupon Code Pill + Copy/Apply */}
                      <div className="flex items-center justify-between gap-2 bg-gray-50 border border-dashed border-gray-300 rounded-xl px-3 py-1.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-[10px] font-bold uppercase text-gray-500">Code:</span>
                          <span className="font-mono text-xs sm:text-sm font-black tracking-wider text-gray-950 truncate">
                            {offer.code}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleApplyTicketCoupon(offer.code)}
                          className={`px-2.5 py-1 rounded-lg text-[10px] sm:text-[11px] font-black uppercase tracking-wider transition-all flex items-center gap-1 shrink-0 cursor-pointer ${
                            isApplied
                              ? 'bg-emerald-600 text-white'
                              : 'bg-gray-950 hover:bg-gray-800 text-white'
                          }`}
                        >
                          {isApplied ? <Check size={12} /> : <Copy size={11} />}
                          <span>{isApplied ? 'Applied' : 'Copy & Apply'}</span>
                        </button>
                      </div>

                      <div className="flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => setExpandedOfferCode(isExpanded ? null : offer.code)}
                          className="text-xs font-bold text-emerald-700 hover:text-emerald-900 cursor-pointer"
                        >
                          {isExpanded ? 'Hide Details' : 'Know More'}
                        </button>
                        {isApplied && (
                          <span className="text-[10px] font-bold text-emerald-700">
                            Ready at checkout
                          </span>
                        )}
                      </div>

                      {isExpanded && (
                        <p className="text-[11px] text-gray-600 leading-relaxed pt-1 border-t border-gray-100">
                          {displayDescription}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 4. Fullscreen Maximize Lightbox Modal */}
      {isMaximized && (
        <div 
          className="fixed inset-0 z-[9999] bg-black/95 backdrop-blur-sm flex flex-col justify-between p-3 sm:p-6 animate-in fade-in duration-200 select-none"
          onClick={() => {
            setIsMaximized(false);
            setIsZoomedIn(false);
          }}
        >
          {/* Top Bar: Title & Action Controls */}
          <div 
            className="flex items-center justify-between text-white w-full z-20 shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 sm:gap-3">
              <span className="text-xs sm:text-sm font-display font-black uppercase tracking-wider text-gray-200 line-clamp-1 max-w-[200px] sm:max-w-md">
                {product.title}
              </span>
              {gallery.length > 1 && (
                <span className="text-[10px] sm:text-xs font-mono bg-white/10 px-2 py-0.5 border border-white/20 text-gray-300 rounded-none">
                  {activeImageIndex + 1} / {gallery.length}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {/* Zoom In / Out Toggle Button */}
              <button
                type="button"
                onClick={() => setIsZoomedIn(!isZoomedIn)}
                className="px-2.5 py-1.5 bg-white/10 hover:bg-white/20 text-white border border-white/20 rounded-none transition-colors cursor-pointer flex items-center gap-1.5 text-xs font-bold"
                title={isZoomedIn ? "Reset Zoom" : "Zoom In"}
              >
                {isZoomedIn ? <ZoomOut size={15} /> : <ZoomIn size={15} />}
                <span className="hidden sm:inline">{isZoomedIn ? "100%" : "Zoom"}</span>
              </button>

              {/* Close Button */}
              <button
                type="button"
                onClick={() => {
                  setIsMaximized(false);
                  setIsZoomedIn(false);
                }}
                className="px-3 py-1.5 bg-white text-black hover:bg-amber-400 rounded-none transition-colors cursor-pointer flex items-center gap-1 font-black text-xs"
                title="Close (Esc)"
              >
                <X size={16} strokeWidth={2.5} />
                <span className="hidden sm:inline">ESC</span>
              </button>
            </div>
          </div>

          {/* Center Image Viewport */}
          <div 
            className="relative flex-1 flex items-center justify-center overflow-auto my-2 p-2"
            onClick={() => {
              setIsMaximized(false);
              setIsZoomedIn(false);
            }}
          >
            <div 
              className={`relative transition-transform duration-300 ${isZoomedIn ? 'scale-150 cursor-zoom-out' : 'cursor-zoom-in'}`}
              onClick={(e) => {
                e.stopPropagation();
                setIsZoomedIn(!isZoomedIn);
              }}
              title={isZoomedIn ? "Click to zoom out" : "Click to zoom in"}
            >
              <ProductMedia
                src={gallery[activeImageIndex]}
                alt={product.title}
                mode="player"
                className="max-h-[75vh] sm:max-h-[80vh] max-w-[92vw] object-contain rounded-none shadow-2xl bg-[#0e1015]"
              />
            </div>

            {/* Lightbox Prev Button */}
            {gallery.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handlePrevImage(e);
                }}
                className="absolute left-2 sm:left-6 top-1/2 -translate-y-1/2 p-3 bg-black/70 hover:bg-black text-white border border-white/20 rounded-none transition-all cursor-pointer shadow-xl z-20"
                title="Previous Image (←)"
              >
                <ChevronLeft size={22} strokeWidth={2.5} />
              </button>
            )}

            {/* Lightbox Next Button */}
            {gallery.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleNextImage(e);
                }}
                className="absolute right-2 sm:right-6 top-1/2 -translate-y-1/2 p-3 bg-black/70 hover:bg-black text-white border border-white/20 rounded-none transition-all cursor-pointer shadow-xl z-20"
                title="Next Image (→)"
              >
                <ChevronRight size={22} strokeWidth={2.5} />
              </button>
            )}
          </div>

          {/* Bottom Thumbnails Strip (if > 1) */}
          {gallery.length > 1 && (
            <div 
              className="flex items-center justify-center gap-2 overflow-x-auto py-1 z-20 shrink-0"
              onClick={(e) => e.stopPropagation()}
            >
              {gallery.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setActiveImageIndex(idx);
                    setIsZoomedIn(false);
                  }}
                  className={`w-12 h-16 rounded-none border-2 overflow-hidden bg-black/50 p-0.5 shrink-0 transition-all cursor-pointer ${
                    activeImageIndex === idx ? 'border-amber-400 scale-105 shadow-md' : 'border-white/30 opacity-60 hover:opacity-100'
                  }`}
                >
                  <ProductMedia src={img} alt="" mode="thumb" className="w-full h-full object-contain rounded-none" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* High-Conversion Mobile Sticky Bottom Purchase Bar */}
      {showMobileStickyBar && (
        <div className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-gray-200 p-2.5 sm:p-3 md:hidden shadow-2xl flex items-center justify-between gap-3 animate-in slide-in-from-bottom-5 duration-200 select-none">
          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-1.5">
              <span className={`text-base font-display font-black ${buttonDisplayPrice < offerAdjustedPrice ? 'text-emerald-700' : 'text-gray-950'}`}>
                ₹{buttonDisplayPrice.toLocaleString('en-IN')}
              </span>
              {buttonDisplayPrice < offerAdjustedPrice && (
                <span className="text-[11px] text-gray-400 line-through font-semibold">
                  ₹{offerAdjustedPrice.toLocaleString('en-IN')}
                </span>
              )}
              {selectedSize && (
                <span className="text-[9.5px] uppercase font-bold text-gray-600 bg-gray-100 px-1.5 py-0.5 rounded">
                  {selectedSize.name}
                </span>
              )}
            </div>
            <span className="text-[9px] text-emerald-600 font-bold tracking-tight truncate">
              {freeDeliveryThreshold <= 0 || buttonDisplayPrice >= freeDeliveryThreshold ? '🎉 Free Delivery' : 'Fast Pan-India Dispatch'}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => validateAndExecute(onAddToCart)}
              disabled={product.stock <= 0}
              className="px-3.5 py-2.5 rounded-xl border border-gray-950 text-gray-950 font-black text-[11px] uppercase tracking-wider bg-white active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50"
            >
              <ShoppingBag size={13} />
              <span>Add</span>
            </button>
            <button
              type="button"
              onClick={() => validateAndExecute(onBuyNow)}
              disabled={product.stock <= 0}
              className={`px-4 py-2.5 rounded-xl bg-[#041E42] text-white font-black text-[11px] uppercase tracking-wider active:scale-95 transition-all flex items-center gap-1.5 shadow-md cursor-pointer disabled:opacity-50 ${
                product.stock > 0 ? 'flash-sweep-cta' : ''
              }`}
            >
              <CreditCard size={13} className="relative z-10" />
              <span className="relative z-10">Buy Now</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
