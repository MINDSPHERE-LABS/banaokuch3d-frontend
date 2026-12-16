import React, { useState, useEffect, useRef } from 'react';
import type { Product } from '../types';
import { 
  ShoppingBag, ChevronLeft, ChevronRight, CreditCard, 
  Plus, Minus, Maximize2, X, ZoomIn, ZoomOut,
  TicketPercent, Info, IndianRupee, ArrowLeftRight, Truck, Tag, Check, Copy
} from 'lucide-react';
import { ProductCard } from './ProductCard';
import { ProductMedia } from './ProductMedia';
import {
  CHECKOUT_COUPON_OFFERS,
  getSavedCouponCode,
  saveCouponCode
} from '../utils/coupons';

interface ProductDetailsProps {
  product: Product;
  allProducts?: Product[];
  onAddToCart: (product: Product, quantity?: number) => void;
  onAddToWishlist: (product: Product) => void;
  onBuyNow: (product: Product, quantity?: number) => void;
  onViewDetails?: (product: Product) => void;
  onQuickAdd?: (product: Product) => void;
  onRefundClick?: () => void;
  isWishlisted?: boolean;
}

export const ProductDetails: React.FC<ProductDetailsProps> = ({
  product,
  allProducts = [],
  onAddToCart,
  onAddToWishlist,
  onBuyNow,
  onViewDetails,
  onQuickAdd,
  onRefundClick
}) => {
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const hasValidDiscountPrice =
    product.discount_price !== null &&
    product.discount_price !== undefined &&
    product.discount_price > 0 &&
    product.discount_price < (product.price ?? Infinity);
  const basePrice = product.price_a5 ?? (hasValidDiscountPrice ? product.discount_price! : (product.price ?? 89));
  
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
          list.push({ name: primaryDim, price: basePrice, originalPrice: product.price });
        }
        list.push(
          ...product.size_variants.map(sv => ({
            name: sv.name,
            price: sv.price,
            originalPrice: sv.original_price ?? null
          }))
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
  }, [product, basePrice]);

  const [selectedSize, setSelectedSize] = useState<{ name: string; price: number; originalPrice?: number | null } | null>(
    availableSizes.length > 0 ? availableSizes[0] : null
  );

  const REQUIRED_PHOTOS = 5;
  const [customPhotos, setCustomPhotos] = useState<(string | null)[]>(Array(REQUIRED_PHOTOS).fill(null));
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [openAccordion, setOpenAccordion] = useState<number | null>(0);
  const [showOffersModal, setShowOffersModal] = useState(false);
  const [expandedOfferCode, setExpandedOfferCode] = useState<string | null>(null);
  const [appliedCouponCode, setAppliedCouponCode] = useState<string>(() => getSavedCouponCode());

  const handleApplyTicketCoupon = (code: string) => {
    saveCouponCode(code);
    setAppliedCouponCode(code);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
  };
  const sliderRef = useRef<HTMLDivElement>(null);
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
  }, [product, availableSizes]);

  const unitPrice = selectedSize ? selectedSize.price : basePrice;
  const totalPrice = unitPrice * quantity;
  const displayActualPrice =
    selectedSize?.originalPrice && selectedSize.originalPrice > unitPrice
      ? selectedSize.originalPrice
      : product.price;
  const hasDiscount = Boolean(displayActualPrice && unitPrice < displayActualPrice);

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

    return paidCount * unitPrice;
  }, [quantity, unitPrice, product, totalPrice]);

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
    // Serialize all uploaded photos as JSON array string
    const photosJson = JSON.stringify(customPhotos.filter(Boolean));
    return {
      ...product,
      price: unitPrice,
      discount_price: null,
      selected_size: selectedSize ? selectedSize.name : undefined,
      custom_photo: photosJson || undefined
    };
  };

  const validateAndExecute = (action: (p: Product, qty?: number) => void) => {
    if (product.has_custom_options && product.allow_photo_upload && uploadedCount < REQUIRED_PHOTOS) {
      setPhotoError(`⚠️ Please upload all ${REQUIRED_PHOTOS} photos before proceeding. (${uploadedCount}/${REQUIRED_PHOTOS} added)`);
      return;
    }
    setPhotoError(null);
    const itemToAdd = getCustomizedProduct();
    action(itemToAdd, quantity);
  };

  // Sample up to 10 random products across all categories for Related Products
  const relatedProducts = React.useMemo(() => {
    const pId = product.id || product._id;
    const filtered = allProducts.filter(p => (p.id || p._id) !== pId);
    // Shuffle array
    const shuffled = [...filtered].sort(() => 0.5 - Math.random());
    return shuffled.slice(0, 10);
  }, [allProducts, product]);

  const scrollSlider = (direction: 'left' | 'right') => {
    if (sliderRef.current) {
      const scrollAmount = direction === 'left' ? -300 : 300;
      sliderRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };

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
              className="w-full h-full object-contain transition-all duration-300 rounded-none group-hover:scale-[1.01] block"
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
                  className={`w-16 h-16 rounded-none border-2 overflow-hidden bg-[#f8f9fa] p-0.5 shrink-0 transition-all cursor-pointer ${
                    activeImageIndex === idx ? 'border-[#041E42] shadow-sm' : 'border-gray-200 opacity-70 hover:opacity-100'
                  }`}
                >
                  <ProductMedia src={img} alt="" mode="thumb" className="w-full h-full object-contain rounded-none" />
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
            <div className="mb-3 flex items-baseline gap-2.5 select-none">
              <span className="text-2xl sm:text-3xl font-display font-black text-gray-950">
                ₹{unitPrice.toLocaleString('en-IN')}
              </span>
              {hasDiscount && (
                <>
                  <span className="text-sm line-through text-gray-400 font-normal">
                    ₹{displayActualPrice.toLocaleString('en-IN')}
                  </span>
                  <span className="text-xs font-extrabold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                    {Math.round(((displayActualPrice - unitPrice) / displayActualPrice) * 100)}% OFF
                  </span>
                </>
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
                  Get this as low as ₹{(product.offer_price && product.offer_price > 0 ? product.offer_price : Math.max(1, Math.round(unitPrice * 0.85))).toLocaleString('en-IN')}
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
                    Easy 5 days return
                  </a>
                </div>

                <div className="flex flex-col items-center gap-1.5">
                  <div className="w-9 h-9 rounded-full bg-white shadow-2xs flex items-center justify-center text-gray-700">
                    <Truck size={15} />
                  </div>
                  <span className="text-[11px] font-semibold text-gray-800 leading-tight">
                    Free Delivery
                  </span>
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

            {/* Custom Photo Upload Section — 5 Photos Required */}
            {Boolean(product.has_custom_options && product.allow_photo_upload) && (
              <div className="mb-5 rounded-2xl overflow-hidden border border-blue-100 bg-gradient-to-b from-blue-50/60 to-white">
                {/* Header */}
                <div className="flex items-center justify-between px-4 pt-4 pb-3 border-b border-blue-100">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[11px] font-black uppercase tracking-wide text-slate-800 flex items-center gap-1.5">
                      📸 Upload Your 5 Photos
                    </span>
                    <span className="text-[9.5px] text-slate-500 font-medium">All 5 photos are required to place your order</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {/* Progress pill */}
                    <span className={`text-[9px] font-black px-2.5 py-1 rounded-full border ${
                      uploadedCount === REQUIRED_PHOTOS
                        ? 'bg-green-100 text-green-700 border-green-200'
                        : 'bg-blue-100 text-blue-700 border-blue-200'
                    }`}>
                      {uploadedCount === REQUIRED_PHOTOS ? '✅ All set!' : `${uploadedCount} / ${REQUIRED_PHOTOS}`}
                    </span>
                  </div>
                </div>

                {/* 5-Square Grid */}
                <div className="grid grid-cols-5 gap-2 p-3">
                  {customPhotos.map((photo, idx) => (
                    <div key={idx} className="relative flex flex-col items-center gap-1">
                      {photo ? (
                        /* Filled slot — preview */
                        <div className="relative w-full aspect-square rounded-none overflow-hidden border-2 border-green-400 shadow-sm group">
                          <img
                            src={photo}
                            alt={`Photo ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                          {/* Overlay on hover */}
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1 flex-col">
                            {/* Re-upload */}
                            <label className="cursor-pointer bg-white/90 text-slate-800 text-[8px] font-bold px-2 py-0.5 rounded-none hover:bg-white transition">
                              Change
                              <input
                                type="file"
                                accept="image/*"
                                onChange={handlePhotoFileChange(idx)}
                                className="hidden"
                              />
                            </label>
                            {/* Remove */}
                            <button
                              type="button"
                              onClick={() => handleRemovePhoto(idx)}
                              className="bg-red-500 text-white text-[8px] font-bold px-2 py-0.5 rounded-none hover:bg-red-600 transition"
                            >
                              Remove
                            </button>
                          </div>
                          {/* Green check badge */}
                          <div className="absolute top-1 right-1 w-4 h-4 bg-green-500 rounded-none flex items-center justify-center shadow">
                            <span className="text-white text-[8px] font-black">✓</span>
                          </div>
                        </div>
                      ) : (
                        /* Empty slot */
                        <label className={`w-full aspect-square flex flex-col items-center justify-center border-2 border-dashed rounded-none cursor-pointer transition-all select-none
                          ${photoError ? 'border-red-400 bg-red-50 hover:border-red-500' : 'border-slate-300 bg-white hover:border-blue-400 hover:bg-blue-50/50'}
                        `}>
                          <span className="text-xl leading-none mb-1">+</span>
                          <span className="text-[8px] font-bold text-slate-500 leading-none">Photo {idx + 1}</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handlePhotoFileChange(idx)}
                            className="hidden"
                          />
                        </label>
                      )}
                    </div>
                  ))}
                </div>

                {/* Progress bar */}
                <div className="px-3 pb-3">
                  <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${uploadedCount === REQUIRED_PHOTOS ? 'bg-green-500' : 'bg-blue-500'}`}
                      style={{ width: `${(uploadedCount / REQUIRED_PHOTOS) * 100}%` }}
                    />
                  </div>
                  {photoError && (
                    <p className="mt-2 text-[9.5px] font-bold text-red-600 flex items-center gap-1">
                      {photoError}
                    </p>
                  )}
                  {uploadedCount === REQUIRED_PHOTOS && (
                    <p className="mt-1.5 text-[9.5px] font-bold text-green-700 flex items-center gap-1">
                      ✅ All 5 photos uploaded — you're good to go!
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
                  {offerAdjustedPrice < totalPrice && (
                    <span className="text-[9px] font-semibold text-slate-400 line-through">
                      ₹{totalPrice.toLocaleString('en-IN')}
                    </span>
                  )}
                  <span className={`font-extrabold ${offerAdjustedPrice < totalPrice ? 'text-green-600' : ''}`}>
                    ₹{offerAdjustedPrice.toLocaleString('en-IN')}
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

      {/* 2. Related Products Horizontal Carousel (10 Random Products across all categories) */}
      {relatedProducts.length > 0 && (
        <div className="border-t border-gray-100 pt-8 mt-4 text-left">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg sm:text-xl font-display font-black text-gray-955 uppercase tracking-tight">
              Related 3D Printed Logos
            </h3>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => scrollSlider('left')}
                className="p-2 rounded-full border border-gray-200 text-gray-600 hover:bg-gray-100 transition-colors cursor-pointer"
                aria-label="Previous related products"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                onClick={() => scrollSlider('right')}
                className="p-2 rounded-full border border-gray-200 text-gray-600 hover:bg-gray-100 transition-colors cursor-pointer"
                aria-label="Next related products"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>

          <div 
            ref={sliderRef}
            className="flex items-stretch gap-4 overflow-x-auto pb-4 no-scrollbar scroll-smooth"
          >
            {relatedProducts.map((relProd) => (
              <div 
                key={relProd.id || relProd._id || relProd.slug} 
                className="w-56 sm:w-72 shrink-0"
              >
                <ProductCard
                  product={relProd}
                  onAddToCart={onAddToCart}
                  onBuyNow={onBuyNow}
                  onAddToWishlist={onAddToWishlist}
                  onViewDetails={onViewDetails}
                  onQuickAdd={onQuickAdd}
                  isWishlisted={false}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. Customer Community Showcase Collage (Masonry Layout with Dynamic Variable Aspect Ratios) */}
      <div className="border-t border-gray-100 pt-10 mt-6 text-left select-none">
        <div className="mb-6 flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-black uppercase tracking-widest text-[#041E42] bg-blue-50 px-2.5 py-1 rounded-full border border-blue-100">
              COMMUNITY SANCTUARIES
            </span>
          </div>
          <h3 className="text-xl sm:text-2xl font-display font-black text-gray-950 uppercase tracking-tight">
            Where Our Art Finds Its Home
          </h3>
          <p className="text-xs sm:text-sm text-gray-600 font-medium">
            Real rooms, gaming setups, and creative spaces brought to life by the Banaokuch3D community.
          </p>
        </div>

        {/* Dynamic Masonry Collage Grid - Variable image sizes with seamless interlocking columns */}
        <div className="columns-2 sm:columns-3 md:columns-4 gap-3.5 space-y-3.5">
          {[
            { src: '/customers-review-images/mock-up-2.webp', aspect: 'aspect-[4/5]', caption: 'Gaming Setup Sanctuary ♥' },
            { src: '/customers-review-images/spiderman_Master_A3_19844x7016.png', aspect: 'aspect-[16/9]', caption: 'Custom Wall Logo Display ♥' },
            { src: '/customers-review-images/59_jpg.webp', aspect: 'aspect-[3/4]', caption: 'Bedroom Wall Centerpiece ♥' },
            { src: '/customers-review-images/poster_A3_L_01.png', aspect: 'aspect-[4/3]', caption: 'Large 14" 3D Wall Logo ♥' },
            { src: '/customers-review-images/spiderman_Panel_01.png', aspect: 'aspect-[3/4]', caption: 'Comic Art Frame ♥' },
            { src: '/customers-review-images/download.jpg', aspect: 'aspect-[1/1]', caption: 'Cozy Workspace Vibe ♥' },
            { src: '/customers-review-images/ironman_master_4961x10524.png', aspect: 'aspect-[9/16]', caption: 'Desk & Wall 3D Logo Setup ♥' },
            { src: '/customers-review-images/spiderman_Panel_02.png', aspect: 'aspect-[4/5]', caption: 'Superhero Collection ♥' },
            { src: '/customers-review-images/spiderman_Panel_03.png', aspect: 'aspect-[3/4]', caption: 'Framed Art Piece ♥' }
          ].map((item, idx) => (
            <div 
              key={idx} 
              className={`relative ${item.aspect} w-full overflow-hidden bg-gray-100 rounded-none group border border-gray-200/70 shadow-2xs hover:shadow-lg transition-all duration-300 break-inside-avoid mb-3.5`}
            >
              <img 
                src={item.src} 
                alt="Community space print" 
                loading="lazy"
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-104"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                }}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-3">
                <span className="text-[10px] font-bold text-white bg-black/50 px-2.5 py-1 rounded-full backdrop-blur-xs flex items-center gap-1">
                  <span>{item.caption}</span>
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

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
                        {offer.discountLabel}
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
                        <span className="text-xs sm:text-sm font-bold text-gray-900 leading-snug">
                          {offer.title}
                        </span>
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
                          {offer.description}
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
              <span className="text-base font-display font-black text-gray-950">
                ₹{offerAdjustedPrice.toLocaleString('en-IN')}
              </span>
              {selectedSize && (
                <span className="text-[9.5px] uppercase font-bold text-gray-600 bg-gray-100 px-1.5 py-0.5 rounded">
                  {selectedSize.name}
                </span>
              )}
            </div>
            <span className="text-[9px] text-emerald-600 font-bold tracking-tight truncate">
              {offerAdjustedPrice >= 999 ? '🎉 Free Delivery' : 'Fast Pan-India Dispatch'}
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
