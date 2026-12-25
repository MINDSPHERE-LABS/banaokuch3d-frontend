import React from 'react';
import { X, User, UserPlus, Heart, LogOut } from 'lucide-react';

interface SidebarDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectCategory: (category: string | null) => void;
  onNavigateTab: (tab: 'home' | 'search' | 'wishlist' | 'cart' | 'profile') => void;
  isLoggedIn: boolean;
  userProfile: any;
  onOpenAuth: () => void;
  onLogout: () => void;
  categoriesList?: string[];
  onSelectPolaroid?: () => void;
  onAboutClick?: () => void;
  onTermsClick?: () => void;
  onShippingClick?: () => void;
  onRefundClick?: () => void;
  onCancelOrderClick?: () => void;
  onPrivacyClick?: () => void;
  onOpenSplitNewArrivals?: () => void;
  onOpenSinglePosters?: () => void;
}

const CORE_CATEGORIES = [
  { label: 'Logo Signs', category: 'Logo Signs' },
  { label: 'Anime Figures', category: 'Anime Figures' },
  { label: 'Props', category: 'Props' },
  { label: 'Lamp / Light Box', category: 'Lamp / Light Box' },
  { label: 'Custom Name / Signs / Logo', category: 'Custom Name / Signs / Logo' },
  { label: 'Custom 3D Prints', category: 'Custom 3D Prints', isCustomPrints: true }
];

export const SidebarDrawer: React.FC<SidebarDrawerProps> = ({
  isOpen,
  onClose,
  onSelectCategory,
  onNavigateTab,
  isLoggedIn,
  userProfile,
  onOpenAuth,
  onLogout,
  onSelectPolaroid,
  onAboutClick,
  onTermsClick,
  onShippingClick,
  onRefundClick,
  onCancelOrderClick,
  onPrivacyClick
}) => {
  if (!isOpen) return null;

  const handleCategoryClick = (cat: string | null) => {
    onSelectCategory(cat);
    onClose();
  };

  const handleTabClick = (tab: 'home' | 'search' | 'wishlist' | 'cart' | 'profile') => {
    onNavigateTab(tab);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex select-none">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200"
      />

      {/* Drawer Content */}
      <div className="relative bg-white w-80 max-w-[85vw] h-full shadow-2xl flex flex-col animate-in slide-in-from-left duration-300">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-150 bg-white">
          <span className="text-base font-bold text-gray-900">Menu</span>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-gray-100 text-gray-600 hover:text-black transition-colors cursor-pointer"
            aria-label="Close menu"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Navigation Body */}
        <div className="flex-grow overflow-y-auto">
          <div className="flex flex-col divide-y divide-gray-100 text-left">
            <button
              onClick={() => handleCategoryClick(null)}
              className="w-full flex items-center justify-between px-5 py-3.5 text-sm font-semibold text-gray-950 hover:bg-gray-50 transition-colors cursor-pointer"
            >
              <span>All Products</span>
            </button>

            {CORE_CATEGORIES.map((item) => (
              <button
                key={item.category}
                onClick={() => {
                  if (item.isCustomPrints && onSelectPolaroid) {
                    onSelectPolaroid();
                    onClose();
                  } else {
                    handleCategoryClick(item.category);
                  }
                }}
                className="w-full flex items-center justify-between px-5 py-3.5 text-sm font-medium text-gray-900 hover:bg-gray-50 transition-colors cursor-pointer"
              >
                <span>{item.label}</span>
              </button>
            ))}

            <button
              onClick={() => {
                onClose();
                window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
              }}
              className="w-full flex items-center justify-between px-5 py-3.5 text-sm font-medium text-gray-900 hover:bg-gray-50 transition-colors cursor-pointer"
            >
              <span>Happy Customers</span>
            </button>

            <a
              href="mailto:support@banaokuch3d.com"
              className="w-full flex items-center justify-between px-5 py-3.5 text-sm font-medium text-gray-900 hover:bg-gray-50 transition-colors cursor-pointer"
            >
              <span>Support</span>
            </a>

            <button
              onClick={() => {
                onClose();
                onAboutClick?.();
              }}
              className="w-full flex items-center justify-between px-5 py-3.5 text-sm font-medium text-gray-900 hover:bg-gray-50 transition-colors cursor-pointer"
            >
              <span>About Us</span>
            </button>

            <button
              onClick={() => {
                onClose();
                onTermsClick?.();
              }}
              className="w-full flex items-center justify-between px-5 py-3.5 text-sm font-medium text-gray-900 hover:bg-gray-50 transition-colors cursor-pointer"
            >
              <span>Terms of Service</span>
            </button>

            <button
              onClick={() => {
                onClose();
                onShippingClick?.();
              }}
              className="w-full flex items-center justify-between px-5 py-3.5 text-sm font-medium text-gray-900 hover:bg-gray-50 transition-colors cursor-pointer"
            >
              <span>Shipping Policy</span>
            </button>

            <button
              onClick={() => {
                onClose();
                onRefundClick?.();
              }}
              className="w-full flex items-center justify-between px-5 py-3.5 text-sm font-medium text-gray-900 hover:bg-gray-50 transition-colors cursor-pointer"
            >
              <span>Refund Policy</span>
            </button>

            <button
              onClick={() => {
                onClose();
                onCancelOrderClick?.();
              }}
              className="w-full flex items-center justify-between px-5 py-3.5 text-sm font-medium text-gray-900 hover:bg-gray-50 transition-colors cursor-pointer"
            >
              <span>Cancel Order</span>
            </button>

            <button
              onClick={() => {
                onClose();
                onPrivacyClick?.();
              }}
              className="w-full flex items-center justify-between px-5 py-3.5 text-sm font-medium text-gray-900 hover:bg-gray-50 transition-colors cursor-pointer"
            >
              <span>Privacy Policy</span>
            </button>

            {/* Account Utilities */}
            <div className="pt-2 flex flex-col divide-y divide-gray-100 bg-gray-50/50">
              {isLoggedIn ? (
                <>
                  <button
                    onClick={() => handleTabClick('profile')}
                    className="w-full flex items-center gap-3 px-5 py-3.5 text-sm font-medium text-gray-900 hover:bg-gray-100 transition-colors cursor-pointer"
                  >
                    <User size={18} className="text-gray-600" />
                    <span>My Account ({userProfile?.name?.split(' ')[0] || 'User'})</span>
                  </button>
                  <button
                    onClick={() => {
                      onLogout();
                      onClose();
                    }}
                    className="w-full flex items-center gap-3 px-5 py-3.5 text-sm font-medium text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                  >
                    <LogOut size={18} />
                    <span>Sign Out</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={() => {
                      onClose();
                      onOpenAuth();
                    }}
                    className="w-full flex items-center gap-3 px-5 py-3.5 text-sm font-medium text-gray-900 hover:bg-gray-100 transition-colors cursor-pointer"
                  >
                    <User size={18} className="text-gray-600" />
                    <span>Sign In</span>
                  </button>
                  <button
                    onClick={() => {
                      onClose();
                      onOpenAuth();
                    }}
                    className="w-full flex items-center gap-3 px-5 py-3.5 text-sm font-medium text-gray-900 hover:bg-gray-100 transition-colors cursor-pointer"
                  >
                    <UserPlus size={18} className="text-gray-600" />
                    <span>Create an Account</span>
                  </button>
                </>
              )}

              <button
                onClick={() => handleTabClick('wishlist')}
                className="w-full flex items-center gap-3 px-5 py-3.5 text-sm font-medium text-gray-900 hover:bg-gray-100 transition-colors cursor-pointer"
              >
                <Heart size={18} className="text-gray-600" />
                <span>My Wish List</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
