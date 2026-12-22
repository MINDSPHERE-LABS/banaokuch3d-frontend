import React, { useState, useMemo } from 'react';
import type { Product } from '../types';
import { ProductCard } from './ProductCard';
import { Footer } from './Footer';
import { getImageUrl, isVideoUrl } from '../utils/image';
import { 
  ArrowLeft, Layers, ArrowRight
} from 'lucide-react';

export interface SinglePosterCategoryItem {
  name: string;
  category: string;
  subtitle: string;
  badge: string;
  image: string;
  accentColor: string;
}

export const SINGLE_POSTER_CATEGORIES: SinglePosterCategoryItem[] = [
  {
    name: 'Logo Signs',
    category: 'Logo Signs',
    subtitle: '3D Desk Collectibles, Wall Emblems & Display Signs',
    badge: 'BEST SELLER',
    image: '/hero-slide1.webp',
    accentColor: '#dc2626'
  },
  {
    name: 'Lamp / Light Box',
    category: 'Lamp / Light Box',
    subtitle: 'Backlit 3D Light Boxes & Ambient Desk Lamps',
    badge: 'LED GLOW',
    image: '/hero-slide2.webp',
    accentColor: '#f59e0b'
  },
  {
    name: 'Custom Name / Signs / Logo',
    category: 'Custom Name / Signs / Logo',
    subtitle: 'Custom Desk Nameplates, Studio Signs & Brand Logos',
    badge: 'PERSONALIZED',
    image: '/cat-superhero-poster.webp',
    accentColor: '#0284c7'
  },
  {
    name: 'Custom 3D Prints',
    category: 'Custom 3D Prints',
    subtitle: 'Upload Your Reference Photo for Custom 3D Printing',
    badge: 'CUSTOM UPLOAD',
    image: '/polaroid-category-banner.webp',
    accentColor: '#16a34a'
  }
];

interface SinglePostersPageProps {
  products: Product[];
  wishlist: Product[];
  onNavigateHome: () => void;
  onCategorySelect: (categoryKey: string) => void;
  onAddToCart?: (product: Product, quantity?: number) => void;
  onBuyNow?: (product: Product, quantity?: number) => void;
  onAddToWishlist: (product: Product) => void;
  onViewDetails: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  onLoadMore?: () => void;
  hasMore?: boolean;
  loadingMore?: boolean;
  // Footer callbacks
  onAboutClick?: () => void;
  onTermsClick?: () => void;
  onShippingClick?: () => void;
  onRefundClick?: () => void;
  onCancelOrderClick?: () => void;
  onPrivacyClick?: () => void;
  onOpenSplitNewArrivals?: () => void;
  onOpenSinglePosters?: () => void;
}

export const SinglePostersPage: React.FC<SinglePostersPageProps> = ({
  products,
  wishlist,
  onNavigateHome,
  onCategorySelect,
  onAddToCart,
  onBuyNow,
  onAddToWishlist,
  onViewDetails,
  onQuickAdd,
  onLoadMore,
  hasMore,
  loadingMore,
  onAboutClick,
  onTermsClick,
  onShippingClick,
  onRefundClick,
  onCancelOrderClick,
  onPrivacyClick,
  onOpenSplitNewArrivals,
  onOpenSinglePosters
}) => {
  const [selectedSubTab, setSelectedSubTab] = useState<string>('all');
  const [visibleCount, setVisibleCount] = useState<number>(18);

  const handleSubTabChange = (newTab: string) => {
    setSelectedSubTab(newTab);
    setVisibleCount(18);
  };

  // Match test for Banaokuch3D core categories
  const isMatch = (p: Product, targetKey: string): boolean => {
    if (!p || !p.category) return false;
    const pCat = p.category.toLowerCase().trim();
    const pTitle = (p.title || '').toLowerCase().trim();
    const lowerKey = targetKey.toLowerCase().trim();

    if (lowerKey === 'logo signs' || lowerKey === 'logo sign') {
      const isLampOrCustom =
        pCat.includes('lamp') ||
        pCat.includes('light') ||
        pTitle.includes('light box') ||
        pTitle.includes('lightbox') ||
        pTitle.includes('lamp') ||
        pCat.includes('custom 3d');
      return (
        pCat === 'logo signs' ||
        pCat === 'special edition' ||
        pCat.includes('logo') ||
        pCat.includes('desk') ||
        (!isLampOrCustom &&
          (pTitle.includes('logo') ||
            pTitle.includes('sign') ||
            pTitle.includes('desk') ||
            pTitle.includes('collectible')))
      );
    }

    if (lowerKey === 'lamp / light box' || lowerKey === 'lamp/light box') {
      return (
        pCat.includes('lamp') ||
        pCat.includes('light box') ||
        pCat.includes('lightbox') ||
        pCat.includes('backlit') ||
        pTitle.includes('lamp') ||
        pTitle.includes('light box') ||
        pTitle.includes('lightbox')
      );
    }

    if (lowerKey === 'custom name / signs / logo') {
      return (
        pCat.includes('custom name') ||
        pCat.includes('nameplate') ||
        pCat.includes('signage') ||
        pCat === 'customization' ||
        pTitle.includes('custom name') ||
        pTitle.includes('nameplate')
      );
    }

    if (lowerKey === 'custom 3d prints') {
      return pCat.includes('custom 3d') || Boolean(p.allow_photo_upload);
    }

    return pCat === lowerKey;
  };

  // Filter 3D logo products
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (!p || !p.category) return false;
      if (selectedSubTab === 'all') return true;
      return isMatch(p, selectedSubTab);
    });
  }, [products, selectedSubTab]);

  // Sliced products for 18-items-at-a-time pagination
  const visibleProducts = useMemo(() => {
    return filteredProducts.slice(0, visibleCount);
  }, [filteredProducts, visibleCount]);

  return (
    <div className="w-full text-left select-none pb-12">
      {/* 1. Only Clean Back to Home Navigation Button (Aligned) */}
      <div className="mb-4 sm:mb-6">
        <button
          onClick={onNavigateHome}
          className="inline-flex items-center gap-2 text-xs font-bold text-gray-800 hover:text-black bg-gray-100 hover:bg-gray-200 px-4 py-2 rounded-full transition-all cursor-pointer shadow-xs active:scale-95 border-0"
          style={{ border: 0 }}
        >
          <ArrowLeft size={14} className="stroke-[2.5]" />
          <span>Back to Home</span>
        </button>
      </div>

      {/* 2. Creative Minimalist Header (Zero Borders, Clean Typography) */}
      <div className="mb-6 sm:mb-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-1">
          <div>
            <span className="text-[11px] sm:text-xs font-extrabold uppercase tracking-widest text-red-600">
              Banaokuch3D Catalog
            </span>
            <h1 className="text-2xl sm:text-4xl font-display font-black uppercase text-[#0e0d0d] tracking-tight mt-0.5">
              Explore by Category
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 font-medium mt-1 max-w-xl">
              Precision 3D printed logo signs, light boxes, custom name signage, and personalized 3D prints crafted in matte PLA+ &amp; PETG.
            </p>
          </div>
        </div>
      </div>

      {/* 3. Aesthetic Portrait Category Cards (border: 0px, 3:4 Aspect Ratio, Matching Grid) */}
      <div className="mb-12 sm:mb-14">
        <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-4 gap-3 sm:gap-4 md:gap-5">
          {SINGLE_POSTER_CATEGORIES.map((cat) => {
            const matchedProduct = products.find(
              (p) => isMatch(p, cat.category) && p.thumbnail && !isVideoUrl(p.thumbnail)
            );
            const cardImage = matchedProduct ? getImageUrl(matchedProduct.thumbnail) : cat.image;
            return (
              <div
                key={cat.category}
                onClick={() => onCategorySelect(cat.category)}
                className="group relative rounded-2xl overflow-hidden cursor-pointer aspect-[3/4] shadow-sm hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1 flex flex-col justify-between p-3.5 sm:p-5 border-0"
                style={{ border: 0 }}
                role="button"
                tabIndex={0}
                aria-label={`Explore ${cat.name}`}
              >
                {/* High-Resolution Artwork (border: 0px) */}
                <img
                  src={cardImage}
                  alt={cat.name}
                  loading="lazy"
                  className="absolute inset-0 w-full h-full object-cover object-center group-hover:scale-108 transition-transform duration-700 ease-out border-0"
                  style={{ border: 0 }}
                />

              {/* Cinematic Vignette Gradient Scrim (Zero Borders) */}
              <div 
                className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/45 to-transparent group-hover:via-black/55 transition-colors border-0" 
                style={{ border: 0 }} 
              />

              {/* Floating Accent Tag (border: 0px) */}
              <div className="relative z-10 mb-auto">
                <span
                  className="inline-block text-[9px] sm:text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full text-white backdrop-blur-md shadow-xs border-0"
                  style={{ backgroundColor: `${cat.accentColor}dd`, border: 0 }}
                >
                  {cat.badge}
                </span>
              </div>

              {/* Bottom Typography & Animated Action */}
              <div className="relative z-10 text-left">
                <h3 className="font-display font-black text-white text-sm sm:text-base md:text-lg uppercase tracking-tight leading-tight group-hover:text-amber-400 transition-colors">
                  {cat.name}
                </h3>
                <p className="text-[10px] sm:text-xs text-gray-200 line-clamp-1 mt-0.5 font-medium opacity-90">
                  {cat.subtitle}
                </p>

                <div className="mt-2.5 flex items-center gap-1.5 text-[10px] sm:text-xs font-bold text-amber-300 group-hover:translate-x-1 transition-transform">
                  <span>Explore Category</span>
                  <ArrowRight size={12} className="stroke-[2.5]" />
                </div>
              </div>
            </div>
            );
          })}
        </div>
      </div>

      {/* 4. Live Products Catalog Explorer with Category Pills */}
      <div id="catalog-explorer" className="mb-14 scroll-mt-24">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 pb-2">
          <div>
            <h2 className="text-lg sm:text-xl font-display font-black uppercase text-[#0e0d0d] tracking-tight">
              All Products
            </h2>
            <p className="text-xs text-gray-500 font-medium">
              Browse all 3D creations or filter by category directly
            </p>
          </div>
          <span 
            className="text-xs font-bold text-gray-600 bg-gray-100 px-3 py-1 rounded-full w-fit border-0" 
            style={{ border: 0 }}
          >
            {filteredProducts.length} Products
          </span>
        </div>

        {/* Clean Pill Sub-Tabs (border: 0px) */}
        <div className="flex items-center gap-2 overflow-x-auto pb-3 mb-6 no-scrollbar text-xs whitespace-nowrap">
          <button
            onClick={() => handleSubTabChange('all')}
            className={`px-4 py-2 rounded-full font-bold transition-all cursor-pointer border-0 ${
              selectedSubTab === 'all'
                ? 'bg-black text-white shadow-sm'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
            style={{ border: 0 }}
          >
            All Products
          </button>

          {SINGLE_POSTER_CATEGORIES.map((cat) => {
            const isActive = selectedSubTab === cat.category;
            return (
              <button
                key={cat.category}
                onClick={() => handleSubTabChange(cat.category)}
                className={`px-4 py-2 rounded-full font-bold transition-all cursor-pointer border-0 ${
                  isActive
                    ? 'bg-black text-white shadow-sm'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
                style={{ border: 0 }}
              >
                {cat.name}
              </button>
            );
          })}
        </div>

        {/* Live Product Cards Grid (Matching Category Grid Alignment) */}
        {filteredProducts.length === 0 ? (
          <div 
            className="w-full py-14 px-4 text-center bg-gray-50 rounded-2xl flex flex-col items-center justify-center gap-2 border-0" 
            style={{ border: 0 }}
          >
            <Layers className="w-9 h-9 text-gray-400" strokeWidth={1.5} />
            <p className="text-sm font-bold text-gray-800">
              No products in this category yet
            </p>
            <p className="text-xs text-gray-500 max-w-sm">
              New 3D creations are added frequently! Select another category or browse all products above.
            </p>
            <button
              onClick={() => handleSubTabChange('all')}
              className="mt-2 text-xs font-bold text-red-600 hover:underline cursor-pointer border-0"
              style={{ border: 0 }}
            >
              View All Products →
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-4 gap-3 sm:gap-4 md:gap-5">
              {visibleProducts.map((product) => (
                <ProductCard
                  key={product.id || product._id || product.slug}
                  product={product}
                  onAddToCart={onAddToCart}
                  onBuyNow={onBuyNow}
                  onAddToWishlist={onAddToWishlist}
                  onViewDetails={onViewDetails}
                  onQuickAdd={onQuickAdd}
                  isWishlisted={wishlist.some(
                    (p) => (p.id || p._id) === (product.id || product._id)
                  )}
                  showQuickAdd={true}
                />
              ))}
            </div>

            {/* Load More Button (Loads 18 products at once) */}
            {(visibleCount < filteredProducts.length || (hasMore && onLoadMore)) && (
              <div className="flex flex-col items-center justify-center mt-10 mb-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setVisibleCount((prev) => prev + 18);
                    if (onLoadMore && hasMore) {
                      onLoadMore();
                    }
                  }}
                  disabled={loadingMore}
                  className="group inline-flex items-center justify-center gap-2.5 px-8 py-3.5 rounded-full bg-black hover:bg-zinc-800 text-white font-black text-xs sm:text-sm uppercase tracking-wider transition-all duration-300 shadow-md hover:shadow-lg active:scale-95 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed border-0"
                  style={{ border: 0 }}
                >
                  {loadingMore ? (
                    <div className="flex items-center gap-2">
                      <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Loading...</span>
                    </div>
                  ) : (
                    <>
                      <span>Load More 3D Logos</span>
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400 group-hover:scale-125 transition-transform" />
                    </>
                  )}
                </button>
                <span className="text-[11px] text-gray-500 font-semibold tracking-wide">
                  Showing {visibleProducts.length} of {filteredProducts.length} 3D logos
                </span>
              </div>
            )}
          </>
        )}
      </div>

      {/* 5. Brand Footer (Clean Full-Width Alignment) */}
      <div className="-mx-3 sm:-mx-6 lg:-mx-8 mt-14">
        <Footer
          onAboutClick={onAboutClick}
          onTermsClick={onTermsClick}
          onShippingClick={onShippingClick}
          onRefundClick={onRefundClick}
          onCancelOrderClick={onCancelOrderClick}
          onPrivacyClick={onPrivacyClick}
          onOpenSplitNewArrivals={onOpenSplitNewArrivals}
          onOpenSinglePosters={onOpenSinglePosters}
          onCategoryClick={onCategorySelect}
        />
      </div>
    </div>
  );
};
