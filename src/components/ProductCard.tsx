import React from 'react';
import type { Product } from '../types';
import { Heart } from 'lucide-react';
import { ProductMedia } from './ProductMedia';
import { getEffectivePrice } from '../utils/price';

interface ProductCardProps {
  product: Product;
  onAddToCart?: (product: Product) => void;
  onBuyNow?: (product: Product) => void;
  onAddToWishlist: (product: Product) => void;
  onViewDetails?: (product: Product) => void;
  onQuickAdd?: (product: Product) => void;
  isWishlisted: boolean;
  showQuickAdd?: boolean;
}

export const ProductCard: React.FC<ProductCardProps> = ({ 
  product, 
  onAddToCart,
  onBuyNow,
  onAddToWishlist,
  onViewDetails,
  onQuickAdd,
  isWishlisted,
  showQuickAdd = true
}) => {
  const effectivePrice = getEffectivePrice(product);
  const hasDiscount = Boolean(product.price && product.price > effectivePrice);
  const discountPercent = hasDiscount ? Math.round(((product.price - effectivePrice) / product.price) * 100) : 0;
  const savings = hasDiscount ? Math.round(product.price - effectivePrice) : 0;

  return (
    <div 
      onClick={() => onViewDetails?.(product)}
      className="group bg-white cursor-pointer flex flex-col h-full select-none text-left"
    >
      {/* Product Image Container - 1:1 Square Aspect Ratio */}
      <div className="relative aspect-square overflow-hidden bg-[#f8f9fa] border-0 p-1.5 w-full flex items-center justify-center">
        {/* Top-Left Product Badges ("Best Seller", "New", "% OFF") */}
        <div className="absolute top-2.5 left-2.5 z-10 flex flex-col items-start gap-1">
          {product.best_seller && (
            <span className="bg-amber-400 text-gray-950 text-[8px] sm:text-[9px] font-black px-2 py-0.5 tracking-wider select-none uppercase shadow-2xs">
              Best Seller
            </span>
          )}
          {product.new_arrival && (
            <span className="bg-[#5c8b7c] text-white text-[8px] sm:text-[9px] font-semibold px-2 py-0.5 tracking-wider select-none uppercase">
              New
            </span>
          )}
          {hasDiscount && (
            <span className="bg-red-600 text-white text-[8px] sm:text-[9px] font-black px-2 py-0.5 tracking-wider select-none uppercase">
              {discountPercent}% OFF
            </span>
          )}
        </div>

        {/* Float Wishlist Heart Button on Top-Right */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            onAddToWishlist(product);
          }}
          className="absolute top-2.5 right-2.5 z-10 p-1.5 rounded-full bg-white/90 text-gray-500 hover:text-red-500 hover:bg-white transition-all shadow-xs"
        >
          <Heart 
            size={14} 
            fill={isWishlisted ? "currentColor" : "none"} 
            className={isWishlisted ? "text-red-500" : "text-gray-400"} 
          />
        </button>

        {/* 3D Logo Product Image / Video */}
        <ProductMedia
          src={product.thumbnail}
          alt={product.title}
          mode="preview"
          loading="lazy"
          decoding="async"
          onError={(e) => {
            const target = e.currentTarget;
            target.onerror = null;
            target.src = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300" viewBox="0 0 300 300"><rect width="300" height="300" fill="%23f8fafc"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" font-family="sans-serif" font-size="14" fill="%2364748b">3D Logo Image</text></svg>';
          }}
          className="w-full h-full object-contain transition-transform duration-500 group-hover:scale-103"
        />
      </div>

      {/* BUY NOW Button */}
      {showQuickAdd && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (onBuyNow) {
              onBuyNow(product);
            } else if (onViewDetails) {
              onViewDetails(product);
            } else if (onAddToCart) {
              onAddToCart(product);
            } else if (onQuickAdd) {
              onQuickAdd(product);
            }
          }}
          className="w-full py-2 bg-black text-white text-[10px] sm:text-xs font-black uppercase tracking-wider hover:bg-gray-800 transition-colors my-1.5 cursor-pointer rounded-none"
        >
          BUY NOW
        </button>
      )}

      {/* Info Details Section matching reference screenshot */}
      <div className="flex flex-col gap-0.5 px-0.5 mt-1">
        {/* MORE SIZES AVAILABLE */}
        <span className="text-[9px] sm:text-[10px] uppercase tracking-wider text-gray-400 font-medium">
          MORE SIZES AVAILABLE
        </span>

        {/* Product Title */}
        <h3 className="text-xs sm:text-sm font-normal text-gray-800 line-clamp-1 group-hover:text-black transition-colors">
          <a
            href={`/product/${product.slug || product.id || product._id}`}
            onClick={(e) => {
              e.preventDefault();
              onViewDetails?.(product);
            }}
            className="hover:underline text-inherit"
          >
            {product.title}
          </a>
        </h3>

        {/* Price Row + Discount Savings Below */}
        <div className="flex flex-col gap-0.5 mt-0.5">
          <div className="flex items-baseline gap-1.5 flex-wrap text-xs sm:text-sm font-bold text-gray-900">
            <span>Rs. {effectivePrice.toFixed(2)}</span>
            {hasDiscount && (
              <span className="text-[11px] font-normal text-gray-400 line-through">
                Rs. {product.price.toFixed(2)}
              </span>
            )}
          </div>
          {hasDiscount && (
            <span className="text-[10px] sm:text-[11px] font-extrabold text-emerald-700">
              {discountPercent}% OFF · Save ₹{savings.toLocaleString('en-IN')}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
