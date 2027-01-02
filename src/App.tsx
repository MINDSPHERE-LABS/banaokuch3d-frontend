import { useState, useEffect, useRef, useMemo, Suspense, lazy } from 'react';
import { getApiBaseSync } from './api/config';
import { fetchProducts, fetchProductBySlug } from './api/products';
import { fetchStoreSettings } from './api/settings';
import { getEffectivePrice } from './utils/price';
import { calculateCartItems, groupCalculatedCartItems } from './utils/cartOffers';
import type { GroupedCartItem } from './utils/cartOffers';
import {
  getAppliedCartPricing,
  getCheckoutOfferPercent,
  getGroupCouponOffer,
  useAppliedCouponCode
} from './utils/coupons';
import type { Product, StoreSettings } from './types';
import { ProductCard } from './components/ProductCard';
import { ProductDetails } from './components/ProductDetails';
import { AuthModal } from './components/AuthModal';
import { Footer } from './components/Footer';
import { SEO } from './components/SEO';
import { BrandBuffer } from './components/BrandBuffer';
import { BrandLogo } from './components/BrandLogo';
import { SidebarDrawer } from './components/SidebarDrawer';
import { QuickAddModal } from './components/QuickAddModal';
import { CustomerReviews } from './components/CustomerReviews';
import { CartDrawer } from './components/CartDrawer';
import { SearchModal } from './components/SearchModal';
import { ProductMedia } from './components/ProductMedia';

// Code-split heavy views for high-performance initial loading
const CheckoutForm = lazy(() => import('./components/CheckoutForm').then(m => ({ default: m.CheckoutForm })));
const OrderConfirmation = lazy(() => import('./components/OrderConfirmation').then(m => ({ default: m.OrderConfirmation })));
const OrderSuccessModal = lazy(() => import('./components/OrderSuccessModal').then(m => ({ default: m.OrderSuccessModal })));
const AboutUsPage = lazy(() => import('./components/AboutUsPage').then(m => ({ default: m.AboutUsPage })));
const TermsOfServicePage = lazy(() => import('./components/TermsOfServicePage').then(m => ({ default: m.TermsOfServicePage })));
const ShippingPolicyPage = lazy(() => import('./components/ShippingPolicyPage').then(m => ({ default: m.ShippingPolicyPage })));
const RefundPolicyPage = lazy(() => import('./components/RefundPolicyPage').then(m => ({ default: m.RefundPolicyPage })));
const CancelOrderPage = lazy(() => import('./components/CancelOrderPage').then(m => ({ default: m.CancelOrderPage })));
const PrivacyPolicyPage = lazy(() => import('./components/PrivacyPolicyPage').then(m => ({ default: m.PrivacyPolicyPage })));
const SinglePostersPage = lazy(() => import('./components/SinglePostersPage').then(m => ({ default: m.SinglePostersPage })));
import { initVisitorTracker } from './utils/visitorTracker';
import { trackViewContent, trackAddToCart, trackPurchase } from './utils/metaPixel';
import { 
  fetchUserCart, syncUserCart, mergeGuestCart,
  fetchUserWishlist, addToUserWishlist, removeFromUserWishlist,
  createOrder, fetchUserOrders, updateUserProfile, getMe
} from './api/auth';
import type { UserProfile } from './api/auth';
import { 
  X, Check, ShoppingBag, Heart, Search, Home, User, Menu, Sparkles, Layers,
  Flame, Zap, Truck, ArrowRight
} from 'lucide-react';

interface Toast {
  id: number;
  message: string;
  type: 'success' | 'info';
}

interface IntendedAction {
  type: 'WISHLIST' | 'CHECKOUT' | 'PROFILE' | 'ADD_TO_CART' | 'BUY_NOW';
  payload?: any;
}

const ITEMS_PER_PAGE = 18;

const HERO_SLIDES = [
  {
    image: '/hero-slide1.webp',
    line1: 'TURN ICONS',
    line2: 'INTO REALITY',
    gradient: 'from-rose-400 via-amber-300 to-red-400'
  }
];

const HOME_GIF_CATEGORIES = [
  {
    title: 'Logo Signs',
    category: 'Logo Signs',
    gif: '/categories/logo-signs.webp',
    subtitle: 'Desk & Wall Logos'
  },
  {
    title: 'Anime Figures',
    category: 'Anime Figures',
    gif: '/categories/anime-figures.webp',
    subtitle: '3D Collectibles'
  },
  {
    title: 'Props',
    category: 'Props',
    gif: '/categories/props.webp',
    subtitle: 'Cosplay & Replicas'
  }
];

const CATEGORY_SLUG_MAP: Record<string, string> = {
  lamps: 'Lamp / Light Box',
  lamp: 'Lamp / Light Box',
  'light-box': 'Lamp / Light Box',
  lightbox: 'Lamp / Light Box',
  'light-boxes': 'Lamp / Light Box',
  'lamp-light-box': 'Lamp / Light Box',
  'lamp / light box': 'Lamp / Light Box',
  'lamp/light box': 'Lamp / Light Box',
  'logo-signs': 'Logo Signs',
  'logo-sign': 'Logo Signs',
  logos: 'Logo Signs',
  logo: 'Logo Signs',
  'logo signs': 'Logo Signs',
  'custom-name': 'Custom Name / Signs / Logo',
  'custom-signs': 'Custom Name / Signs / Logo',
  nameplate: 'Custom Name / Signs / Logo',
  'custom name / signs / logo': 'Custom Name / Signs / Logo',
  'custom-3d-prints': 'Custom 3D Prints',
  'custom-3d': 'Custom 3D Prints',
  'custom 3d prints': 'Custom 3D Prints',
  'anime-figures': 'Anime Figures',
  anime: 'Anime Figures',
  'anime figures': 'Anime Figures',
  props: 'Props',
  prop: 'Props'
};

function resolveCategoryFromParam(raw: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const key = trimmed.toLowerCase();
  if (key === 'all' || key === 'all products') return null;
  return CATEGORY_SLUG_MAP[key] || trimmed;
}

function categoryToSlug(category: string): string {
  const lower = category.trim().toLowerCase();
  if (lower === 'lamp / light box' || lower === 'lamp/light box') return 'lamps';
  if (lower === 'logo signs' || lower === 'logo sign') return 'logo-signs';
  if (lower === 'custom name / signs / logo') return 'custom-name';
  if (lower === 'custom 3d prints') return 'custom-3d-prints';
  if (lower === 'anime figures' || lower === 'anime figure') return 'anime-figures';
  if (lower === 'props' || lower === 'prop') return 'props';
  return lower.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function App() {
  const [searchQuery, setSearchQuery] = useState('');
  const [isCartDrawerOpen, setIsCartDrawerOpen] = useState(false);
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [currentSlideIndex, setCurrentSlideIndex] = useState(0);
  const touchStartXRef = useRef<number | null>(null);
  const newArrivalsSliderRef = useRef<HTMLDivElement>(null);

  // Real-time storefront browsing visitor tracker
  useEffect(() => {
    return initVisitorTracker();
  }, []);

  // Automated sliding effect every 5 seconds
  useEffect(() => {
    const slideTimer = setInterval(() => {
      setCurrentSlideIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 5000);
    return () => clearInterval(slideTimer);
  }, []);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null) return;
    const touchEndX = e.changedTouches[0].clientX;
    const diff = touchStartXRef.current - touchEndX;
    if (diff > 30) {
      setCurrentSlideIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    } else if (diff < -30) {
      setCurrentSlideIndex((prev) => (prev === 0 ? HERO_SLIDES.length - 1 : prev - 1));
    }
    touchStartXRef.current = null;
  };
  const [activeTab, setActiveTab] = useState<'home' | 'category_page' | 'single_posters_categories' | 'search' | 'wishlist' | 'cart' | 'profile' | 'details' | 'checkout' | 'confirmation' | 'about' | 'terms' | 'shipping' | 'refund' | 'cancel_order' | 'privacy'>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('page') === 'catalog' || params.get('page') === 'single_posters' || params.get('page') === 'single-posters' || window.location.hash === '#single-posters' || window.location.hash === '#single-posters-categories') {
      return 'single_posters_categories';
    }
    if (params.get('page') === 'about' || window.location.hash === '#about') {
      return 'about';
    }
    if (params.get('page') === 'terms' || window.location.hash === '#terms') {
      return 'terms';
    }
    if (params.get('page') === 'shipping' || window.location.hash === '#shipping') {
      return 'shipping';
    }
    if (params.get('page') === 'refund' || window.location.hash === '#refund') {
      return 'refund';
    }
    if (params.get('page') === 'cancel_order' || params.get('page') === 'cancel' || window.location.hash === '#cancel_order' || window.location.hash === '#cancel') {
      return 'cancel_order';
    }
    if (params.get('page') === 'privacy' || window.location.hash === '#privacy') {
      return 'privacy';
    }
    if (params.has('product') || params.has('p') || window.location.pathname.startsWith('/product/')) {
      return 'details';
    }
    if (params.has('category') || params.has('cat')) {
      return 'category_page';
    }
    const savedTab = sessionStorage.getItem('bk3d_active_tab');
    if (savedTab === 'details') {
      const savedProd = sessionStorage.getItem('bk3d_selected_product');
      if (!savedProd) return 'home';
    }
    return (savedTab || 'home') as any;
  });
  const [previousTab, setPreviousTab] = useState<'home' | 'search' | 'wishlist'>(() => {
    return (sessionStorage.getItem('bk3d_previous_tab') || 'home') as any;
  });

  const isInitialUrlChecked = useRef(false);
  
  // Cart & Wishlist state (hydrate guest cart immediately from localStorage so refresh never flashes empty)
  const [appliedCartCoupon, setAppliedCartCoupon] = useAppliedCouponCode();
  const [cart, setCart] = useState<Product[]>(() => {
    if (localStorage.getItem('bk3d_token')) return [];
    try {
      const saved = localStorage.getItem('bk3d_guest_cart');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });
  const [wishlist, setWishlist] = useState<Product[]>([]);
  const [buyNowItems, setBuyNowItems] = useState<Product[] | null>(() => {
    try {
      const saved = sessionStorage.getItem('bk3d_buy_now_items');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {}
    return null;
  });
  const [storeSettings, setStoreSettings] = useState<StoreSettings | null>(null);
  const [completedOrder, setCompletedOrder] = useState<any>(null);
  const lastTrackedProductIdRef = useRef<string | null>(null);
  
  // Detail state
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(() => {
    const saved = sessionStorage.getItem('bk3d_selected_product');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) {}
    }
    return null;
  });
  const [quickAddProduct, setQuickAddProduct] = useState<Product | null>(null);
  
  // Toast notifications state
  const [toasts, setToasts] = useState<Toast[]>([]);

  // Infinite Scroll States with instant local storage cache for 0ms loading across all browser sessions
  const [productsList, setProductsList] = useState<Product[]>(() => {
    try {
      const saved = localStorage.getItem('bk3d_cached_products_v4');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {}
    return [];
  });
  const [catalogProducts, setCatalogProducts] = useState<Product[]>(() => productsList);
  const [skip, setSkip] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState<boolean>(() => productsList.length === 0);
  const retryTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Categories & Slidebar Drawer state (supports direct URL links like /?category=lamps)
  const [selectedCategory, setSelectedCategory] = useState<string | null>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return resolveCategoryFromParam(params.get('category') || params.get('cat'));
    } catch {
      return null;
    }
  });
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [categoriesList, setCategoriesList] = useState<string[]>(["All Products"]);

  // Category selection handler: opens dedicated category page view
  const handleCategorySelect = (category: string | null) => {
    const nextCategory = !category || category === "All Products" ? null : category;
    const isSameCategory = nextCategory === selectedCategory;

    setSelectedCategory(nextCategory);
    setSelectedProduct(null);
    setSkip(0);
    setHasMore(true);
    setActiveTab('category_page');
    setSidebarOpen(false);
    try {
      const targetUrl = nextCategory
        ? `/?category=${encodeURIComponent(categoryToSlug(nextCategory))}`
        : '/?page=catalog';
      if (`${window.location.pathname}${window.location.search}` !== targetUrl) {
        window.history.pushState({}, '', targetUrl);
      }
    } catch (e) {}
    window.scrollTo({ top: 0, behavior: 'smooth' });

    if (nextCategory === null) {
      if (catalogProducts.length > 0) {
        setProductsList(catalogProducts);
      } else if (isSameCategory && productsList.length === 0) {
        fetchPage(0, true);
      }
    } else if (isSameCategory) {
      if (productsList.length === 0) {
        fetchPage(0, true);
      }
    } else {
      setProductsList([]);
    }
  };

  // User Profile & Authentication States
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('bk3d_token'));
  const [userProfile, setUserProfile] = useState<UserProfile | null>(() => {
    const saved = localStorage.getItem('bk3d_user');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) {}
    }
    return null;
  });
  const isLoggedIn = !!token;

  // Profile Edit fields
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');

  // Protected actions recovery queues
  const [intendedAction, setIntendedAction] = useState<IntendedAction | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  // Checkout & Order Confirmation States
  const [placedOrder, setPlacedOrder] = useState<{
    orderId: string;
    name: string;
    phone: string;
    address: string;
    paymentMethod: string;
    cart: Product[];
    grandTotal: number;
  } | null>(() => {
    const saved = sessionStorage.getItem('bk3d_placed_order');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) {}
    }
    return null;
  });

function sanitizeForStorage(obj: any): any {
  if (!obj) return obj;
  try {
    const clone = JSON.parse(JSON.stringify(obj));
    const cleanItem = (item: any) => {
      if (!item) return;
      if (typeof item.custom_photo === 'string' && item.custom_photo.startsWith('data:')) {
        item.custom_photo = '[Custom Photo Attached]';
      }
    };

    if (Array.isArray(clone)) {
      clone.forEach(cleanItem);
    } else if (typeof clone === 'object') {
      if (Array.isArray(clone.items)) {
        clone.items.forEach(cleanItem);
      }
      cleanItem(clone);
    }
    return clone;
  } catch (e) {
    return obj;
  }
}

  // Safe storage helper that strips large Base64 strings to prevent QuotaExceededError
  const safeSetStorage = (storage: Storage, key: string, value: any) => {
    try {
      if (typeof value === 'string') {
        storage.setItem(key, value);
      } else {
        const sanitized = sanitizeForStorage(value);
        storage.setItem(key, JSON.stringify(sanitized));
      }
    } catch (e) {
      console.warn(`Storage quota exceeded or error for key ${key}:`, e);
    }
  };

  // Persist routing states to sessionStorage safely & clean URL query param when navigating away from details
  useEffect(() => {
    safeSetStorage(sessionStorage, 'bk3d_active_tab', activeTab);
    if (activeTab !== 'details' && isInitialUrlChecked.current) {
      const params = new URLSearchParams(window.location.search);
      const isProductPath = window.location.pathname.startsWith('/product/');
      if (params.has('product') || params.has('p') || isProductPath) {
        try {
          const targetUrl = activeTab === 'single_posters_categories'
            ? '/?page=catalog'
            : activeTab === 'category_page' && selectedCategory
              ? `/?category=${encodeURIComponent(categoryToSlug(selectedCategory))}`
              : '/';
          window.history.replaceState({}, '', targetUrl);
        } catch (e) {}
      } else if (activeTab === 'home' && (params.has('category') || params.has('cat'))) {
        try {
          window.history.replaceState({}, '', '/');
        } catch (e) {}
      }
    }
  }, [activeTab]);

  // Always reset window scroll position to top when switching tabs or viewing product details
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  }, [activeTab, selectedProduct]);

  useEffect(() => {
    safeSetStorage(sessionStorage, 'bk3d_previous_tab', previousTab);
  }, [previousTab]);

  useEffect(() => {
    if (selectedProduct) {
      safeSetStorage(sessionStorage, 'bk3d_selected_product', selectedProduct);
    } else {
      try { sessionStorage.removeItem('bk3d_selected_product'); } catch (e) {}
      if (activeTab !== 'details' && isInitialUrlChecked.current) {
        const params = new URLSearchParams(window.location.search);
        const isProductPath = window.location.pathname.startsWith('/product/');
        if (params.has('product') || params.has('p') || isProductPath) {
          try {
            const targetUrl = activeTab === 'single_posters_categories' ? '/?page=catalog' : '/';
            window.history.replaceState({}, '', targetUrl);
          } catch (e) {}
        }
      }
    }
  }, [selectedProduct, activeTab]);

  useEffect(() => {
    if (placedOrder) {
      safeSetStorage(sessionStorage, 'bk3d_placed_order', placedOrder);
    } else {
      try { sessionStorage.removeItem('bk3d_placed_order'); } catch (e) {}
    }
  }, [placedOrder]);

  useEffect(() => {
    if (buyNowItems && buyNowItems.length > 0) {
      const compactItems = buyNowItems.map(({ gallery: _g, ...rest }) => rest);
      try {
        sessionStorage.setItem('bk3d_buy_now_items', JSON.stringify(sanitizeForStorage(compactItems)));
      } catch {
        const tinyItems = compactItems.map((it) => ({
          ...it,
          thumbnail: typeof it.thumbnail === 'string' && it.thumbnail.startsWith('data:') ? '' : it.thumbnail,
        }));
        safeSetStorage(sessionStorage, 'bk3d_buy_now_items', tinyItems);
      }
    } else {
      try { sessionStorage.removeItem('bk3d_buy_now_items'); } catch (e) {}
    }
  }, [buyNowItems]);

  // Persistent Order History State
  const [orderHistory, setOrderHistory] = useState<any[]>(() => {
    try {
      const saved = localStorage.getItem('bk3d_orders');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  useEffect(() => {
    safeSetStorage(localStorage, 'bk3d_orders', orderHistory);
  }, [orderHistory]);

  // Toast trigger
  const showToast = (message: string, type: 'success' | 'info' = 'success') => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2500);
  };

  // Convert client cart array to server list
  const toServerCartList = (clientCart: Product[]) => {
    const counts: Record<string, number> = {};
    clientCart.forEach(item => {
      const pid = item.id || item._id;
      if (pid) {
        counts[pid] = (counts[pid] || 0) + 1;
      }
    });
    return Object.entries(counts).map(([pid, qty]) => ({ product_id: pid, quantity: qty }));
  };

  // Convert server cart items list back to client Product array
  const toClientCartList = async (serverItems: any[]) => {
    const clientCart: Product[] = [];
    if (!Array.isArray(serverItems)) return clientCart;

    for (const item of serverItems) {
      if (!item || !item.product_id) continue;
      try {
        const apiBaseUrl = getApiBaseSync();
        const res = await fetch(`${apiBaseUrl}/products/${item.product_id}`);
        if (res.ok) {
          const product = await res.json();
          if (product && (product.id || product._id) && typeof product.price === 'number') {
            const qty = Math.max(1, parseInt(item.quantity) || 1);
            for (let i = 0; i < qty; i++) {
              clientCart.push(product);
            }
          }
        }
      } catch (err) {
        console.error("Failed to load product for cart sync:", err);
      }
    }
    return clientCart;
  };

  // Convert server wishlist IDs to client Product array
  const toClientWishlist = async (ids: string[]) => {
    const wl: Product[] = [];
    if (!Array.isArray(ids)) return wl;

    for (const id of ids) {
      if (!id) continue;
      try {
        const apiBaseUrl = getApiBaseSync();
        const res = await fetch(`${apiBaseUrl}/products/${id}`);
        if (res.ok) {
          const product = await res.json();
          if (product && (product.id || product._id) && typeof product.price === 'number') {
            wl.push(product);
          }
        }
      } catch (err) {
        console.error("Failed to load product for wishlist sync:", err);
      }
    }
    return wl;
  };

function formatDateSafe(dateStr: any): string {
  if (!dateStr) return new Date().toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' });
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) {
      const isoStr = String(dateStr).replace(' ', 'T');
      const d2 = new Date(isoStr);
      if (isNaN(d2.getTime())) return 'Recently';
      return d2.toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' });
    }
    return d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' });
  } catch (e) {
    return 'Recently';
  }
}

  // Load initial Cart and Wishlist based on Authentication state
  useEffect(() => {
    const syncData = async () => {
      if (token) {
        // Authenticated client
        try {
          // If a guest cart is waiting to be merged by handleAuthSuccess, skip overwriting cart here
          if (!localStorage.getItem('bk3d_guest_cart')) {
            const serverCart = await fetchUserCart(token);
            const clientCart = await toClientCartList(serverCart);
            setCart(clientCart);
          }

          const wlIds = await fetchUserWishlist(token);
          const clientWl = await toClientWishlist(wlIds);
          setWishlist(clientWl);

          getMe(token)
            .then((freshProfile) => {
              if (freshProfile && freshProfile.id) {
                setUserProfile((prev) => {
                  const merged = prev ? { ...prev, ...freshProfile } : freshProfile;
                  localStorage.setItem('bk3d_user', JSON.stringify(merged));
                  return merged;
                });
              }
            })
            .catch(() => {});

          try {
            const userOrders = await fetchUserOrders(token);
            const formattedOrders = (Array.isArray(userOrders) ? userOrders : [])
              .map((ord: any) => ({
                orderId: ord.order_id || ord.orderId || 'PO-ORDER',
                items: Array.isArray(ord.items) ? ord.items : [],
                grandTotal: ord.grand_total || ord.grandTotal || 0,
                date: formatDateSafe(ord.created_at || ord.date),
                status: ord.status || 'Processing',
                payment_method: ord.payment_method || '',
                payment_status: ord.payment_status || (ord.payment_method === 'Cash on Delivery' ? 'pending' : (ord.status === 'Processing' || ord.status === 'Paid' ? 'paid' : 'pending')),
                phone: ord.phone || '',
                address: ord.address || '',
                tracking_id: ord.tracking_id || ''
              }))
              .filter((ord: any) => !(ord.status === 'Pending Payment' || (ord.payment_status === 'pending' && ord.payment_method !== 'Cash on Delivery')));
            setOrderHistory(formattedOrders);
          } catch (e) {
            console.error("Order history fetch failed:", e);
          }
        } catch (err: any) {
          console.error("Failed to sync authenticated data:", err);
          // Token expired or invalid (Only logout on explicit 401 or 403 status)
          if (err && (err.status === 401 || err.status === 403)) {
            handleLogout();
            showToast("🔒 Session expired. Please log in again.", "info");
          } else {
            showToast("⚠️ Connection issue. Retrying...", "info");
          }
        }
      } else {
        // Guest client
        const guestCart = localStorage.getItem('bk3d_guest_cart');
        if (guestCart) {
          try {
            setCart(JSON.parse(guestCart));
          } catch {
            setCart([]);
          }
        } else {
          setCart([]);
        }
        setWishlist([]);
      }
    };
    syncData();
  }, [token]);

  // Load store configurations on mount
  useEffect(() => {
    fetchStoreSettings()
      .then((data) => setStoreSettings(data))
      .catch((err) => console.error("Failed to load store settings:", err));
  }, []);

  // Meta Pixel: ViewContent when opening or landing on a product page
  useEffect(() => {
    if (activeTab === 'details' && selectedProduct) {
      const prodKey = String(selectedProduct.id || (selectedProduct as any)._id || selectedProduct.slug || selectedProduct.title);
      if (prodKey && lastTrackedProductIdRef.current !== prodKey) {
        lastTrackedProductIdRef.current = prodKey;
        trackViewContent(selectedProduct);
      }
    } else if (activeTab !== 'details') {
      lastTrackedProductIdRef.current = null;
    }
  }, [activeTab, selectedProduct]);

  // Meta Pixel: Purchase (deduplicated by order_id across both payment-link and standard/COD checkout)
  useEffect(() => {
    if (completedOrder) {
      trackPurchase(completedOrder);
    }
  }, [completedOrder]);

  // Sync Cart changes back to storage
  const syncCartChanges = async (newCart: Product[]) => {
    setCart(newCart);
    if (token) {
      try {
        const serverItems = toServerCartList(newCart);
        await syncUserCart(token, serverItems);
      } catch (err) {
        console.error("Failed to sync cart changes to server:", err);
      }
    } else {
      const compactCart = newCart.map(({ gallery: _g, ...rest }) => rest);
      try {
        localStorage.setItem('bk3d_guest_cart', JSON.stringify(compactCart));
      } catch {
        safeSetStorage(localStorage, 'bk3d_guest_cart', compactCart);
      }
    }
  };

  // Handle Razorpay Redirect Callback verification
  useEffect(() => {
    const handlePaymentRedirectCallback = async () => {
      const searchParams = new URLSearchParams(window.location.search);
      
      const paymentId = searchParams.get('razorpay_payment_id');
      const linkId = searchParams.get('razorpay_payment_link_id');
      const refId = searchParams.get('razorpay_payment_link_reference_id');
      const linkStatus = searchParams.get('razorpay_payment_link_status');
      const signature = searchParams.get('razorpay_signature');

      if (paymentId && linkId && refId && linkStatus && signature) {
        const savedToken = token || localStorage.getItem('bk3d_token');

        // Check and remove the pending order synchronously before starting the async verify link.
        // This prevents duplicate submissions during concurrent React 18 strict mode double-renders.
        const pendingOrderStr = localStorage.getItem('bk3d_pending_order');
        if (!pendingOrderStr) {
          return; // Already processed by a concurrent execution
        }
        localStorage.removeItem('bk3d_pending_order');
        const pending = JSON.parse(pendingOrderStr);

        try {
          const { verifyRazorpayPaymentLink } = await import('./api/payment');
          
          // 1. Verify payment signature with backend
          const verifyRes = await verifyRazorpayPaymentLink(savedToken, {
            razorpay_payment_id: paymentId,
            razorpay_payment_link_id: linkId,
            razorpay_payment_link_reference_id: refId,
            razorpay_payment_link_status: linkStatus,
            razorpay_signature: signature
          });

          if (verifyRes && verifyRes.success) {
            const verifiedPayload = {
              order_id: refId,
              name: pending.name,
              email: pending.email,
              phone: pending.phone,
              address: pending.address,
              payment_method: 'Razorpay UPI',
              items: pending.cart.map((it: any, idx: number) => {
                const photoFromSession = (it.storage_photo_key ? sessionStorage.getItem(it.storage_photo_key) : null) || sessionStorage.getItem(`bk3d_custom_photo_${idx}`);
                return {
                  product_id: it.id || it._id,
                  sku: it.SKU || it.sku || '',
                  SKU: it.SKU || it.sku || '',
                  title: it.title,
                  price: getEffectivePrice(it),
                  thumbnail: it.thumbnail,
                  custom_photo: photoFromSession || it.custom_photo || undefined,
                  custom_text: it.custom_text || undefined,
                  selected_size: it.selected_size
                };
              }),
              grand_total: pending.grandTotal,
              status: 'Processing',
              payment_status: 'paid'
            };

            // 3. Save order to MongoDB database
            await createOrder(savedToken, verifiedPayload);

            // Trigger Success Confirmation Popup Modal ONLY AFTER PAYMENT IS SUCCESSFUL
            setCompletedOrder(verifiedPayload);

            // Clear cart & reset
            await syncCartChanges([]);
            setBuyNowItems(null);
            setActiveTab('home');
            showToast("🎉 Payment verified & order placed!");
          }
        } catch (err: any) {
          alert(`Razorpay payment verification failed: ${err.message || 'Unknown error'}`);
        } finally {
          const cleanUrl = window.location.origin + window.location.pathname;
          window.history.replaceState({}, document.title, cleanUrl);
        }
      }
    };

    handlePaymentRedirectCallback();
  }, [token]);

  // Reset infinite scroll list when search query or category changes
  useEffect(() => {
    if (!searchQuery && !selectedCategory && catalogProducts.length > 0) {
      setProductsList(catalogProducts);
    } else if (searchQuery || selectedCategory) {
      setProductsList([]);
    }
    setSkip(0);
    setHasMore(true);
    fetchPage(0, true);
  }, [searchQuery, selectedCategory]);

  // Update categories list dynamically from loaded product batches without making heavy 100-item API calls
  useEffect(() => {
    if (productsList.length > 0) {
      setCategoriesList((prev) => {
        const set = new Set(prev);
        productsList.forEach(p => {
          if (p.category && p.category.trim()) set.add(p.category.trim());
        });
        return Array.from(set);
      });
    }
  }, [productsList]);

  // Flashing Store Offers for Infinite Marquee Scroller below Navbar
  const flashingOffers = useMemo(() => {
    const freeThreshold = storeSettings?.delivery_charge_threshold ?? 999;
    const prepaidDiscount = storeSettings?.prepaid_discount_percent ?? 15;
    return [
    {
      badge: "MEGA SALE",
      badgeColor: "bg-rose-600 text-white font-black",
      highlight: "DISCOUNTS UP TO 70% OFF",
      text: "Limited-time savings on 3D printed logos, light lamps & collectibles",
      icon: Flame,
      iconColor: "text-rose-400 fill-rose-500/25",
      glowBg: "bg-rose-500/10 border-rose-500/30 shadow-[0_0_8px_rgba(244,63,94,0.35)]"
    },
    {
      badge: "FREE DELIVERY",
      badgeColor: "bg-sky-600 text-white font-black",
      highlight: freeThreshold > 0 ? `FREE DELIVERY OVER ₹${freeThreshold.toLocaleString('en-IN')}` : "FREE DELIVERY ACROSS INDIA",
      text: freeThreshold > 0 ? `Complimentary Pan-India shipping on all orders above ₹${freeThreshold.toLocaleString('en-IN')}` : "Complimentary Pan-India shipping on all orders",
      icon: Truck,
      iconColor: "text-sky-400",
      glowBg: "bg-sky-500/10 border-sky-400/30 shadow-[0_0_8px_rgba(56,189,248,0.35)]"
    },
    {
      badge: "ONLINE OFFER",
      badgeColor: "bg-emerald-600 text-white font-black",
      highlight: prepaidDiscount > 0 ? `EXTRA ${prepaidDiscount}% OFF · CODE: PREPAID15` : "FAST PRIORITY PREPAID DISPATCH",
      text: prepaidDiscount > 0 ? `Apply PREPAID15 at checkout for instant ${prepaidDiscount}% off on online payments` : "Pay online via UPI, Cards or NetBanking for ₹0 COD fee",
      icon: Zap,
      iconColor: "text-emerald-400 fill-emerald-400/25",
      glowBg: "bg-emerald-500/10 border-emerald-500/30 shadow-[0_0_8px_rgba(16,185,129,0.35)]"
    },
    {
      badge: "STORE OFFER",
      badgeColor: "bg-amber-400 text-black font-black",
      highlight: freeThreshold > 0 ? `UP TO 70% OFF · FREE SHIPPING ₹${freeThreshold.toLocaleString('en-IN')}+` : "UP TO 70% OFF · FREE SHIPPING",
      text: "Shop Light Lamps, Special Edition & Anime 3D Creations",
      icon: Sparkles,
      iconColor: "text-amber-300 fill-amber-300/25",
      glowBg: "bg-amber-400/10 border-amber-400/30 shadow-[0_0_8px_rgba(251,191,36,0.25)]"
    }
  ];
  }, [storeSettings?.delivery_charge_threshold, storeSettings?.prepaid_discount_percent]);

  // Filter products strictly for Category Page view (ensures Wall Sets, Split Posters, Single Posters never bleed into each other)
  const categoryProducts = useMemo(() => {
    if (!selectedCategory) return productsList;
    const selLower = selectedCategory.toLowerCase().trim();
    const isSplitCategory = selLower.includes('split');
    const isSingleCategory = selLower.includes('single');

    return productsList.filter(p => {
      if (!p || !p.category) return false;
      const pCat = p.category.toLowerCase().trim();
      const pTitle = (p.title || '').toLowerCase().trim();

      // Check if viewing "All Desk & Signage" / "Collage/Block Kits"
      const isAllCollageKits = 
        selLower === 'collage/block kits' || 
        selLower === 'all collage kits' || 
        selLower === 'collage kits' ||
        selLower === 'all collage';

      if (isAllCollageKits) {
        // Show ALL products of all categories from Collage kits and Wall Sets!
        return (
          pCat.includes('collage') || 
          pCat.includes('colage') || 
          pCat.includes('wall') ||
          pTitle.includes('collage') ||
          pTitle.includes('wall set')
        );
      }

      // 1. Wall Sets: strictly matches products with "wall"
      if (selLower === 'wall sets' || selLower === 'wall set') {
        return pCat.includes('wall') || pTitle.includes('wall');
      }

      // 2. Specific Collage / Block Kits: strictly matches that specific collage category
      if (selLower.includes('collage') || selLower.includes('colage')) {
        const normSel = selLower.replace('colage', 'collage').replace('/', ' ');
        const normPCat = pCat.replace('colage', 'collage').replace('/', ' ');
        return normPCat === normSel || normPCat.includes(normSel) || normSel.includes(normPCat);
      }

      // 3. Wall Sets, Collage, and Polaroids NEVER match poster categories
      if (pCat.includes('wall') || pCat.includes('collage') || pCat.includes('polaroid') || pCat.includes('poloride')) {
        return false;
      }

      // 4. Strict Split vs Single isolation:
      const isMemeContext = selLower.includes('meme') || selLower.includes('funny') || selLower.includes('humor') || pCat.includes('meme') || pCat.includes('funny') || pTitle.includes('meme') || pTitle.includes('funny');
      if (!isMemeContext) {
        if (isSplitCategory) {
          if (pCat.includes('single') || pTitle.includes('single')) return false;
        }
        if (isSingleCategory) {
          if (pCat.includes('split') || pTitle.includes('split')) return false;
        }
      } else {
        if (isSplitCategory) {
          if (pCat.includes('single') && !pCat.includes('split') && !pTitle.includes('split')) return false;
        }
        if (isSingleCategory) {
          if (pCat.includes('split') && !pCat.includes('single') && !pTitle.includes('single')) return false;
        }
      }

      // 5. Direct exact or normalized category match (handling singular/plural '3D logos' vs 'poster')
      const normPCat = pCat.replace(/s\b/g, '');
      const normSel = selLower.replace(/s\b/g, '');
      if (pCat === selLower || normPCat === normSel) {
        return true;
      }

      // 6. Match genre and type strictly
      const checkGenreAndType = (genreWords: string[]) => {
        const matchesGenre = genreWords.some(w => pCat.includes(w) || pTitle.includes(w));
        if (!matchesGenre) return false;
        if (genreWords.includes('meme')) {
          if (isSplitCategory) {
            return pCat.includes('split') || (pTitle.includes('split') && !pTitle.includes('single'));
          }
          if (isSingleCategory) {
            return pCat.includes('single') || pTitle.includes('single') || !pTitle.includes('split');
          }
          return true;
        }
        if (isSplitCategory) {
          return pCat.includes('split') || pTitle.includes('split');
        }
        if (isSingleCategory) {
          return !pCat.includes('split') && !pTitle.includes('split');
        }
        return true;
      };

      if (selLower === 'logo signs' || selLower === 'logo sign') {
        const isLampOrCustom =
          pCat.includes('lamp') ||
          pCat.includes('light') ||
          pTitle.includes('light box') ||
          pTitle.includes('lightbox') ||
          pTitle.includes('lamp') ||
          pCat.includes('custom 3d prints');
        return (
          pCat === 'logo signs' ||
          pCat === 'special edition' ||
          pCat.includes('logo') ||
          pCat.includes('desk') ||
          (!isLampOrCustom && (pTitle.includes('logo') || pTitle.includes('sign') || pTitle.includes('desk') || pTitle.includes('collectible')))
        );
      }

      if (selLower === 'lamp / light box' || selLower === 'lamp/light box') {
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

      if (selLower === 'custom name / signs / logo') {
        return (
          pCat.includes('custom name') ||
          pCat.includes('nameplate') ||
          pCat.includes('signage') ||
          pCat === 'customization' ||
          pTitle.includes('custom name') ||
          pTitle.includes('nameplate')
        );
      }

      if (selLower === 'custom 3d prints') {
        return pCat.includes('custom 3d') || Boolean(p.allow_photo_upload);
      }

      if (selLower === 'anime figures' || selLower === 'anime figure') {
        return (
          pCat === 'anime figures' ||
          pCat.includes('anime') ||
          pCat.includes('figure') ||
          pTitle.includes('anime') ||
          pTitle.includes('figure')
        );
      }

      if (selLower === 'props' || selLower === 'prop') {
        return (
          pCat === 'props' ||
          pCat.includes('prop') ||
          pCat.includes('cosplay') ||
          pTitle.includes('prop') ||
          pTitle.includes('mask') ||
          pTitle.includes('helmet') ||
          pTitle.includes('replica')
        );
      }

      if (selLower.includes('car')) {
        return checkGenreAndType(['supercar', 'car', 'racing', 'f1']);
      }
      if (selLower.includes('anime')) {
        return checkGenreAndType(['anime', 'manga', 'gaming']);
      }
      if (selLower.includes('superbike') || selLower.includes('bike')) {
        return checkGenreAndType(['bike', 'motorcycle']);
      }
      if (selLower.includes('cricket')) {
        return checkGenreAndType(['cricket']);
      }
      if (selLower.includes('superhero')) {
        return checkGenreAndType(['superhero', 'marvel', 'dc']);
      }
      if (selLower.includes('devotional')) {
        return checkGenreAndType(['devotional', 'spiritual']);
      }
      if (selLower.includes('gym')) {
        return checkGenreAndType(['gym', 'fitness']);
      }
      if (selLower.includes('music')) {
        return checkGenreAndType(['music', 'band']);
      }
      if (selLower.includes('meme') || selLower.includes('funny') || selLower.includes('humor')) {
        return checkGenreAndType(['meme', 'funny', 'humor', 'joke']);
      }

      return pCat === selLower;
    });
  }, [productsList, selectedCategory]);

  // Support direct product links & handle Browser/Mobile Back Button (popstate)
  useEffect(() => {
    const handleUrlChange = async () => {
      const params = new URLSearchParams(window.location.search);
      const productSlug = params.get('product') || params.get('p');
      const pathSlug = window.location.pathname.startsWith('/product/') 
        ? window.location.pathname.replace('/product/', '').replace(/\/$/, '')
        : null;
      
      const targetSlug = productSlug || pathSlug;
      if (targetSlug) {
        let foundProduct: Product | null = null;
        try {
          foundProduct = await fetchProductBySlug(targetSlug);
        } catch (err) {
          console.warn("Direct product link backend fetch failed, checking local products list fallback...", err);
        }

        // Fallback: check in productsList
        if (!foundProduct && productsList.length > 0) {
          foundProduct = productsList.find(p => 
            p.slug === targetSlug || 
            p.id === targetSlug || 
            p._id === targetSlug
          ) || null;
        }

        if (foundProduct && (foundProduct.id || foundProduct._id)) {
          setSelectedProduct(foundProduct);
          setActiveTab('details');
          if (productSlug && window.location.pathname !== `/product/${targetSlug}`) {
            try {
              window.history.replaceState({}, '', `/product/${targetSlug}`);
            } catch (e) {}
          }
        } else if (isInitialUrlChecked.current) {
          setSelectedProduct(null);
          setActiveTab('home');
        }
      } else {
        // If URL has no product parameter (e.g. back button clicked), sync category or close details view
        if (isInitialUrlChecked.current) {
          const catParam = params.get('category') || params.get('cat');
          setSelectedProduct(null);
          if (catParam) {
            setSelectedCategory(resolveCategoryFromParam(catParam));
            setActiveTab('category_page');
          } else {
            setActiveTab((prev) => {
              if (prev === 'details') return previousTab || 'home';
              if (prev === 'category_page' && !params.get('page') && !window.location.hash) {
                setSelectedCategory(null);
                return 'home';
              }
              return prev;
            });
          }
        }
      }
      isInitialUrlChecked.current = true;
    };

    // Initial check on page load
    handleUrlChange();

    // Listen for browser back/forward buttons
    window.addEventListener('popstate', handleUrlChange);
    return () => window.removeEventListener('popstate', handleUrlChange);
  }, [previousTab, productsList]);

  // State Refs to prevent infinite observer loops
  const skipRef = useRef(skip);
  const hasMoreRef = useRef(hasMore);
  const loadingMoreRef = useRef(loadingMore);

  useEffect(() => {
    skipRef.current = skip;
    hasMoreRef.current = hasMore;
    loadingMoreRef.current = loadingMore;
  }, [skip, hasMore, loadingMore]);

  // Fetch paginated products safely (2-stage fast initial home paint + background full catalog + wake retry)
  const fetchPage = async (currentSkip: number, isReset: boolean = false, retryAttempt: number = 0) => {
    if (loadingMoreRef.current && !isReset && retryAttempt === 0) return;
    if (retryTimeoutRef.current) {
      clearTimeout(retryTimeoutRef.current);
      retryTimeoutRef.current = null;
    }
    setLoadingMore(true);
    let schedulingRetry = false;
    try {
      const isHomeCatalog = !searchQuery && !selectedCategory;
      const initialHomeLimit = 12;
      const data = await fetchProducts({
        search: searchQuery || undefined,
        category: selectedCategory || undefined,
        skip: isHomeCatalog ? 0 : currentSkip,
        limit: isHomeCatalog ? initialHomeLimit : ITEMS_PER_PAGE,
        summary: true
      });

      const safeData = Array.isArray(data) ? data : [];

      if (isReset || isHomeCatalog) {
        setProductsList(safeData);
        if (safeData.length > 0 && isHomeCatalog) {
          setCatalogProducts(safeData);
          safeSetStorage(localStorage, 'bk3d_cached_products_v4', safeData);
        }
        setHasMore(!isHomeCatalog && safeData.length === ITEMS_PER_PAGE);
        setSkip(isHomeCatalog ? safeData.length : currentSkip + safeData.length);

        // Background-hydrate the rest of the catalog after first paint completes
        if (isHomeCatalog && safeData.length === initialHomeLimit) {
          setTimeout(async () => {
            try {
              const restData = await fetchProducts({
                skip: initialHomeLimit,
                limit: 250,
                summary: true
              });
              if (Array.isArray(restData) && restData.length > 0) {
                const mergeUnique = (prev: Product[]) => {
                  const base = prev.length > 0 ? prev : safeData;
                  const seen = new Set(base.map((p) => p?.id || p?._id));
                  const extras = restData.filter((p) => p && !seen.has(p.id || p._id));
                  return [...base, ...extras];
                };
                setProductsList((prev) => {
                  const merged = mergeUnique(prev);
                  setCatalogProducts(merged);
                  safeSetStorage(localStorage, 'bk3d_cached_products_v4', merged);
                  return merged;
                });
                setSkip(safeData.length + restData.length);
              }
            } catch {
              // Background hydration is best-effort; first batch is already rendered
            }
          }, 80);
        }
      } else {
        setProductsList((prev) => {
          const existingIds = new Set(prev.map(p => p?.id || p?._id));
          const uniques = safeData.filter(p => p && !existingIds.has(p.id || p._id));
          return [...prev, ...uniques];
        });
        setHasMore(safeData.length === ITEMS_PER_PAGE);
        setSkip(currentSkip + safeData.length);
      }
    } catch (err) {
      console.error("Error loading paginated products:", err);
      // If initial load failed while backend is waking/restarting, retry cleanly without flashing empty state
      if (isReset && retryAttempt < 6) {
        schedulingRetry = true;
        retryTimeoutRef.current = setTimeout(() => {
          fetchPage(currentSkip, true, retryAttempt + 1);
        }, 2500);
      }
    } finally {
      if (!schedulingRetry) {
        setLoadingMore(false);
      }
    }
  };

  // Explicit load more handler (loads 18 products per batch)
  const handleLoadMore = () => {
    if (hasMoreRef.current && !loadingMoreRef.current) {
      fetchPage(skipRef.current);
    }
  };

  // Add/Remove Interactions
  const handleAddToCart = (product: Product, quantity: number = 1) => {
    if (product.has_custom_options && product.allow_photo_upload && !product.custom_photo) {
      setSelectedProduct(product);
      setActiveTab('details');
      showToast(`📸 Please upload your photo to customize "${product.title}" before adding to cart.`, 'info');
      return;
    }
    const needsCustomText = product.allow_custom_text === true || (product.allow_custom_text !== false && (/custom\s+names?/i.test(product.title || '') || /custom-names?/i.test(product.slug || '')));
    if (needsCustomText && !(product.custom_text && product.custom_text.trim())) {
      setSelectedProduct(product);
      setActiveTab('details');
      showToast(`✍️ Please enter the name(s) to print for "${product.title}" before adding to cart.`, 'info');
      return;
    }
    const count = Math.max(1, quantity);
    const itemsToAdd: Product[] = Array.from({ length: count }, () => ({ ...product }));
    const newCart = [...cart, ...itemsToAdd];
    syncCartChanges(newCart);
    trackAddToCart([{ product, quantity: count }]);
    setIsCartDrawerOpen(true);
    showToast(`🛒 Added ${count > 1 ? `${count}x ` : ''}"${product.title}" to Bag!`);
  };

  // Quick Add multiple variants batch handler
  const handleQuickAddBatch = (items: { product: Product; sizeName: string; sizePrice: number; qty: number }[]) => {
    const itemsToAdd: Product[] = [];
    items.forEach(it => {
      for (let i = 0; i < it.qty; i++) {
        itemsToAdd.push({
          ...it.product,
          price: it.sizePrice,
          discount_price: null,
          selected_size: it.sizeName
        });
      }
    });

    if (itemsToAdd.length === 0) return;

    const newCart = [...cart, ...itemsToAdd];
    syncCartChanges(newCart);
    trackAddToCart(
      items.map((it) => ({
        product: it.product,
        quantity: it.qty,
        unitPrice: it.sizePrice
      }))
    );
    setIsCartDrawerOpen(true);
    showToast(`🛒 Added ${itemsToAdd.length} items to Bag!`);
  };

  const handleRemoveFromCart = (idx: number) => {
    const newCart = cart.filter((_, i) => i !== idx);
    syncCartChanges(newCart);
  };

  // Protected Action: Wishlist Add/Remove
  const handleAddToWishlist = async (product: Product) => {
    if (!isLoggedIn) {
      setIntendedAction({ type: 'WISHLIST', payload: product });
      setAuthModalOpen(true);
      return;
    }
    const pid = product.id || product._id;
    if (!pid) return;
    const isAlreadyWishlisted = wishlist.some((p) => (p.id || p._id) === pid);
    try {
      if (isAlreadyWishlisted) {
        const wlIds = await removeFromUserWishlist(token!, pid);
        const clientWl = await toClientWishlist(wlIds);
        setWishlist(clientWl);
        showToast(`💔 Removed "${product.title}" from Wishlist.`, 'info');
      } else {
        const wlIds = await addToUserWishlist(token!, pid);
        const clientWl = await toClientWishlist(wlIds);
        setWishlist(clientWl);
        showToast(`💖 Added "${product.title}" to Wishlist!`);
      }
    } catch (err) {
      console.error("Wishlist operation failed:", err);
    }
  };

  // Direct buy triggers single-item checkout without modifying shopping cart
  const handleBuyNow = (product: Product, quantity: number = 1) => {
    if (product.has_custom_options && product.allow_photo_upload && !product.custom_photo) {
      setSelectedProduct(product);
      setActiveTab('details');
      showToast(`📸 Please upload your photo to customize "${product.title}" before buying.`, 'info');
      return;
    }
    const needsCustomText = product.allow_custom_text === true || (product.allow_custom_text !== false && (/custom\s+names?/i.test(product.title || '') || /custom-names?/i.test(product.slug || '')));
    if (needsCustomText && !(product.custom_text && product.custom_text.trim())) {
      setSelectedProduct(product);
      setActiveTab('details');
      showToast(`✍️ Please enter the name(s) to print for "${product.title}" before buying.`, 'info');
      return;
    }
    const count = Math.max(1, quantity);
    const items: Product[] = Array.from({ length: count }, () => ({ ...product }));
    setBuyNowItems(items);
    setSelectedProduct(null);
    fetchStoreSettings()
      .then((data) => setStoreSettings(data))
      .catch((err) => console.error("Failed to refresh settings:", err));
    setActiveTab('checkout');
  };

  // Guest & Authenticated Cart Checkout
  const handleCheckout = () => {
    const missingPhotoItem = cart.find(it => Boolean(it.has_custom_options && it.allow_photo_upload && !it.custom_photo));
    if (missingPhotoItem) {
      setSelectedProduct(missingPhotoItem);
      setActiveTab('details');
      showToast(`📸 Please upload your photo for "${missingPhotoItem.title}" before proceeding to checkout.`, 'info');
      return;
    }
    const missingTextItem = cart.find(it => {
      const needsText = it.allow_custom_text === true || (it.allow_custom_text !== false && (/custom\s+names?/i.test(it.title || '') || /custom-names?/i.test(it.slug || '')));
      return needsText && !(it.custom_text && it.custom_text.trim());
    });
    if (missingTextItem) {
      setSelectedProduct(missingTextItem);
      setActiveTab('details');
      showToast(`✍️ Please enter the name(s) to print for "${missingTextItem.title}" before proceeding to checkout.`, 'info');
      return;
    }
    setBuyNowItems(null);
    fetchStoreSettings()
      .then((data) => setStoreSettings(data))
      .catch((err) => console.error("Failed to refresh settings:", err));
    setActiveTab('checkout');
  };

  const handleRemoveFromCheckout = (idx: number) => {
    if (buyNowItems) {
      const nextItems = buyNowItems.filter((_, i) => i !== idx);
      if (nextItems.length === 0) {
        setBuyNowItems(null);
        setActiveTab('home');
      } else {
        setBuyNowItems(nextItems);
      }
    } else {
      const newCart = cart.filter((_, i) => i !== idx);
      syncCartChanges(newCart);
      if (newCart.length === 0) {
        setActiveTab('home');
      }
    }
  };

  const handleIncreaseGroupQuantity = (group: GroupedCartItem) => {
    const templateItem = group.sample_item;
    const itemToAdd: Product = { ...templateItem };
    delete (itemToAdd as any).cart_index;
    delete (itemToAdd as any).original_unit_price;
    delete (itemToAdd as any).final_price;
    delete (itemToAdd as any).is_free;
    delete (itemToAdd as any).offer_applied;

    const newCart = [...cart, itemToAdd];
    syncCartChanges(newCart);
  };

  const handleDecreaseGroupQuantity = (group: GroupedCartItem) => {
    if (group.cart_indices.length === 0) return;
    const removeIdx = group.cart_indices[group.cart_indices.length - 1];
    const newCart = cart.filter((_, i) => i !== removeIdx);
    syncCartChanges(newCart);
  };

  const handleRemoveGroup = (group: GroupedCartItem) => {
    const removeSet = new Set(group.cart_indices);
    const newCart = cart.filter((_, i) => !removeSet.has(i));
    syncCartChanges(newCart);
  };

  // Auth Handler Success Integration
  const handleAuthSuccess = async (authToken: string, profile: UserProfile) => {
    setToken(authToken);
    setUserProfile(profile);
    localStorage.setItem('bk3d_token', authToken);
    localStorage.setItem('bk3d_user', JSON.stringify(profile));
    setAuthModalOpen(false);
    const greetingName = profile.name?.trim() || 'Guest';
    showToast(`👋 Welcome back, ${greetingName}!`);

    // Retrieve guest cart items
    const guestCartStr = localStorage.getItem('bk3d_guest_cart');
    let guestCartList: Product[] = [];
    if (guestCartStr) {
      try {
        guestCartList = JSON.parse(guestCartStr);
      } catch {}
    }

    let clientCart: Product[] = [];
    try {
      if (guestCartList.length > 0) {
        // Merge guest cart with database cart while preserving local customizations (selected_size, custom_photo, price)
        const guestItems = toServerCartList(guestCartList);
        const mergedServerCart = await mergeGuestCart(authToken, guestItems);
        const serverClientCart = await toClientCartList(mergedServerCart);

        // Re-apply guest item customizations by product id so selected size / custom photo aren't lost
        const guestQueueByPid: Record<string, Product[]> = {};
        guestCartList.forEach((gi) => {
          const pid = String(gi.id || gi._id || '');
          if (!pid) return;
          if (!guestQueueByPid[pid]) guestQueueByPid[pid] = [];
          guestQueueByPid[pid].push(gi);
        });
        clientCart = serverClientCart.map((sc) => {
          const pid = String(sc.id || sc._id || '');
          const matchedGuest = guestQueueByPid[pid]?.shift();
          return matchedGuest ? { ...sc, ...matchedGuest } : sc;
        });

        localStorage.removeItem('bk3d_guest_cart');
      } else {
        const serverCart = await fetchUserCart(authToken);
        clientCart = await toClientCartList(serverCart);
      }
      setCart(clientCart);
    } catch (err) {
      console.error("Cart merging failed:", err);
      if (guestCartList.length > 0) {
        setCart(guestCartList);
      }
    }

    // Sync wishlist
    try {
      const wlIds = await fetchUserWishlist(authToken);
      const clientWl = await toClientWishlist(wlIds);
      setWishlist(clientWl);
    } catch (err) {
      console.error("Wishlist sync failed post-login:", err);
    }

    // Recover intended queue actions
    if (intendedAction) {
      const action = intendedAction;
      setIntendedAction(null); // Clear
      
      if (action.type === 'WISHLIST') {
        const product = action.payload;
        const pid = product.id || product._id;
        if (pid) {
          try {
            const wlIds = await addToUserWishlist(authToken, pid);
            const clientWl = await toClientWishlist(wlIds);
            setWishlist(clientWl);
            showToast(`💖 Added "${product.title}" to Wishlist!`);
          } catch (e) {
            console.error("Post-auth wishlist failed:", e);
          }
        }
      } else if (action.type === 'ADD_TO_CART') {
        const addedItems: Product[] = Array.isArray(action.payload) ? action.payload : [action.payload];
        clientCart = [...clientCart, ...addedItems];
        const serverItems = toServerCartList(clientCart);
        await syncUserCart(authToken, serverItems);
        showToast(`🛒 Added ${addedItems.length} items to Cart!`);
      } else if (action.type === 'BUY_NOW') {
        const items: Product[] = Array.isArray(action.payload) ? action.payload : [action.payload];
        setBuyNowItems(items);
        setSelectedProduct(null);
        fetchStoreSettings()
          .then((data) => setStoreSettings(data))
          .catch((err) => console.error("Failed to load settings:", err));
        setActiveTab('checkout');
      } else if (action.type === 'CHECKOUT') {
        setBuyNowItems(null);
        fetchStoreSettings()
          .then((data) => setStoreSettings(data))
          .catch((err) => console.error("Failed to load settings:", err));
        setActiveTab('checkout');
      } else if (action.type === 'PROFILE') {
        setActiveTab('profile');
      }
    }
  };

  const handleLogout = () => {
    setToken(null);
    setUserProfile(null);
    setCart([]);
    setWishlist([]);
    localStorage.removeItem('bk3d_token');
    localStorage.removeItem('bk3d_user');
    localStorage.removeItem('bk3d_guest_cart');
    showToast("👋 Signed out successfully.", "info");
    setActiveTab('home');
  };

  // Helper to identify custom polaroid photo products
  const isPolaroidProduct = (p: Product) => {
    const cat = (p.category || '').toLowerCase();
    const title = (p.title || '').toLowerCase();
    const slug = (p.slug || '').toLowerCase();
    return cat.includes('poloride') || cat.includes('polaroid') ||
           title.includes('poloride') || title.includes('polaroid') ||
           slug.includes('poloride') || slug.includes('polaroid');
  };

  const handleOpenPolaroid = () => {
    handleCategorySelect('Custom 3D Prints');
  };

  const handleOpenAbout = () => {
    setActiveTab('about');
    setSelectedProduct(null);
    setSelectedCategory(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenTerms = () => {
    setActiveTab('terms');
    setSelectedProduct(null);
    setSelectedCategory(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenShipping = () => {
    setActiveTab('shipping');
    setSelectedProduct(null);
    setSelectedCategory(null);
    fetchStoreSettings()
      .then((data) => setStoreSettings(data))
      .catch((err) => console.error("Failed to refresh store settings:", err));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenRefund = () => {
    setActiveTab('refund');
    setSelectedProduct(null);
    setSelectedCategory(null);
    try {
      window.history.pushState({}, '', '/?page=refund');
    } catch (e) {}
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenCancelOrder = () => {
    setActiveTab('cancel_order');
    setSelectedProduct(null);
    setSelectedCategory(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenPrivacy = () => {
    setActiveTab('privacy');
    setSelectedProduct(null);
    setSelectedCategory(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenSplitNewArrivals = () => {
    const isAlreadyHome = activeTab === 'home';
    if (!isAlreadyHome) {
      setActiveTab('home');
      setSelectedCategory(null);
      setSelectedProduct(null);
    }
    setTimeout(() => {
      const el = document.getElementById('new-arrivals');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else if (newArrivalsSliderRef.current) {
        newArrivalsSliderRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, isAlreadyHome ? 50 : 250);
  };

  const handleOpenSinglePosters = () => {
    const isAlreadyHome = activeTab === 'home';
    if (!isAlreadyHome) {
      setActiveTab('home');
      setSelectedCategory(null);
      setSelectedProduct(null);
    }
    setTimeout(() => {
      const el = document.getElementById('new-arrivals');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else if (newArrivalsSliderRef.current) {
        newArrivalsSliderRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, isAlreadyHome ? 50 : 250);
  };

  const handleOpenSinglePostersCategories = () => {
    setActiveTab('single_posters_categories');
    setSelectedCategory(null);
    setSelectedProduct(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    try {
      window.history.pushState({}, '', '/?page=catalog');
    } catch (e) {}
  };

  // Open details view in-line immediately, and hydrate full gallery/description if summary item
  const openProductDetails = (product: Product) => {
    if (activeTab !== 'details') {
      setPreviousTab(activeTab as any);
    }
    setSelectedProduct(product);
    setActiveTab('details');
    if (product.slug) {
      try {
        window.history.pushState({}, '', `/product/${product.slug}`);
      } catch (e) {}
    }

    const needsFullDetails = !product.gallery || product.gallery.length === 0 || !product.description;
    const lookupSlug = product.slug || product.id || product._id;
    if (needsFullDetails && lookupSlug) {
      fetchProductBySlug(lookupSlug)
        .then((full) => {
          if (full && (full.id || full._id)) {
            setSelectedProduct((curr) => {
              const currId = curr?.id || curr?._id;
              const fullId = full.id || full._id;
              return curr && currId === fullId ? { ...full, ...curr, gallery: full.gallery, description: full.description } : curr;
            });
          }
        })
        .catch(() => {});
    }
  };



  const isTabActive = (tab: 'home' | 'search' | 'wishlist' | 'cart' | 'profile') => {
    return activeTab === tab || 
           (activeTab === 'details' && previousTab === tab) ||
           (tab === 'cart' && (activeTab === 'checkout' || activeTab === 'confirmation'));
  };

  // Handle Profile click protection
  const handleProfileClick = () => {
    if (!isLoggedIn) {
      setIntendedAction({ type: 'PROFILE' });
      setAuthModalOpen(true);
    } else {
      setEditName(userProfile?.name || '');
      setEditEmail(userProfile?.email || '');
      setActiveTab('profile');
    }
  };

  return (
    <div className="min-h-screen bg-white text-gray-950 pb-28 flex flex-col font-sans">
      {/* Dynamic SEO Meta Management & Google Rich Snippets */}
      {activeTab === 'details' && selectedProduct ? (
        <SEO product={selectedProduct} />
      ) : activeTab === 'single_posters_categories' ? (
        <SEO
          title="Single Posters — Anime, Supercars, Cricket & Aesthetic Prints | Banaokuch3D"
          description="Explore high-definition single 3D logos printed on heavy 300+ GSM art cardstock with premium anti-glare matte lamination. Fast delivery across India."
          canonicalUrl="https://banaokuch3d.in/?page=single-posters"
        />
      ) : activeTab === 'category_page' && selectedCategory ? (
        <SEO
          categoryName={selectedCategory}
          canonicalUrl={`https://banaokuch3d.in/?category=${encodeURIComponent(selectedCategory)}`}
        />
      ) : activeTab === 'about' ? (
        <SEO title="About Us | Banaokuch3D" canonicalUrl="https://banaokuch3d.in/?page=about" />
      ) : activeTab === 'terms' ? (
        <SEO title="Terms of Service | Banaokuch3D" canonicalUrl="https://banaokuch3d.in/?page=terms" />
      ) : activeTab === 'shipping' ? (
        <SEO title="Shipping Policy — Free Pan-India Delivery | Banaokuch3D" canonicalUrl="https://banaokuch3d.in/?page=shipping" />
      ) : activeTab === 'refund' ? (
        <SEO title="Refund Policy | Banaokuch3D" canonicalUrl="https://banaokuch3d.in/?page=refund" />
      ) : activeTab === 'cancel_order' ? (
        <SEO title="Cancel Order | Banaokuch3D" canonicalUrl="https://banaokuch3d.in/?page=cancel" />
      ) : activeTab === 'privacy' ? (
        <SEO title="Privacy Policy | Banaokuch3D" canonicalUrl="https://banaokuch3d.in/?page=privacy" />
      ) : (
        <SEO />
      )}

      {/* 1. Modern Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md transition-all select-none">
        {/* Main Navbar */}
        <div className="w-full border-b border-gray-100">
          <div className="max-w-7xl mx-auto w-full py-2.5 sm:py-3.5 px-0 flex items-center justify-between relative">
            {/* Left categories menu & desktop navigation links */}
            <div className="flex items-center gap-2">
              {activeTab !== 'checkout' ? (
                <button 
                  onClick={() => setSidebarOpen(true)}
                  className="p-2 rounded-xl text-gray-700 hover:text-gray-900 hover:bg-gray-100/80 transition-colors cursor-pointer"
                  aria-label="Categories menu"
                >
                  <Menu size={22} />
                </button>
              ) : (
                <div className="w-9 h-9" />
              )}

              <nav className="hidden md:flex items-center gap-4 text-xs font-bold text-gray-700 ml-1">
                <button 
                  type="button"
                  onClick={() => { setActiveTab('home'); setSelectedCategory(null); setSelectedProduct(null); }}
                  className={`hover:text-black transition-colors cursor-pointer bg-transparent border-0 p-0 ${activeTab === 'home' ? 'text-black font-black' : ''}`}
                >
                  Shop
                </button>
                <button 
                  type="button"
                  onClick={() => { setActiveTab('about'); setSelectedCategory(null); setSelectedProduct(null); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                  className={`hover:text-black transition-colors cursor-pointer bg-transparent border-0 p-0 ${activeTab === 'about' ? 'text-black font-black' : ''}`}
                >
                  About Us
                </button>
              </nav>
            </div>

            {/* Brand Logo centered - Reset category & go to All Products */}
            <div 
              onClick={() => {
                setActiveTab('home');
                setSelectedCategory(null);
                setSelectedProduct(null);
                setSearchQuery('');
              }}
              className="absolute left-1/2 -translate-x-1/2 flex items-center cursor-pointer select-none"
            >
              <BrandLogo />
            </div>

            {/* Right Header Actions - Cart & Profile shown on ALL devices (Mobile + Desktop); Search & Wishlist shown on Desktop only */}
            <div className="flex items-center gap-1 sm:gap-2">
              <button 
                onClick={() => setIsSearchModalOpen(true)}
                className="hidden md:flex p-2 rounded-xl text-gray-700 hover:text-gray-900 hover:bg-gray-100/80 transition-all cursor-pointer"
                aria-label="Search"
              >
                <Search size={20} />
              </button>

              <button 
                onClick={() => { 
                  setActiveTab('wishlist'); 
                  setSelectedProduct(null); 
                }}
                className="hidden md:flex relative p-2 rounded-xl text-gray-700 hover:text-gray-900 hover:bg-gray-100/80 transition-all cursor-pointer"
                aria-label="Wishlist"
              >
                <Heart size={20} className={wishlist.length > 0 ? "text-red-500 fill-red-500" : ""} />
                {wishlist.length > 0 && (
                  <span className="absolute top-1 right-1 w-4 h-4 bg-red-600 text-white rounded-full text-[9px] font-black flex items-center justify-center shadow-xs">
                    {wishlist.length}
                  </span>
                )}
              </button>

              <button 
                onClick={() => setIsCartDrawerOpen(true)}
                className="relative p-2 rounded-xl text-gray-700 hover:text-gray-900 hover:bg-gray-100/80 transition-all cursor-pointer"
                aria-label="Cart"
              >
                <ShoppingBag size={20} />
                {cart.length > 0 && (
                  <span className="absolute top-1 right-1 w-4.5 h-4.5 bg-black text-white rounded-full text-[9px] font-black flex items-center justify-center shadow-xs">
                    {cart.length}
                  </span>
                )}
              </button>

              {activeTab !== 'profile' && (
                <button 
                  onClick={handleProfileClick}
                  className="p-2 rounded-xl text-gray-700 hover:text-gray-900 hover:bg-gray-100/80 transition-all cursor-pointer"
                  aria-label="Profile"
                >
                  <User size={20} />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Flashing Infinite Scroller Offer Announcement Strip - Same size as navbar and hero banner */}
        <div className="w-full bg-white">
          <div className="max-w-7xl mx-auto w-full">
            <div 
              onClick={() => {
                if (activeTab !== 'home') {
                  setActiveTab('home');
                  setSelectedCategory(null);
                  setSelectedProduct(null);
                }
              }}
              className="w-full bg-[#09090b] text-white overflow-hidden py-1.5 sm:py-2 select-none cursor-pointer hover:bg-black transition-colors border-none"
              title="Banaokuch3D Special Store Offers"
            >
              <div className="offer-marquee-track flex items-center">
                {[...flashingOffers, ...flashingOffers].map((item, idx) => {
                  const IconComponent = item.icon;
                  return (
                    <div key={idx} className="inline-flex items-center gap-2 px-3 sm:px-5 whitespace-nowrap shrink-0">
                      <span className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border ${item.glowBg} transition-transform`}>
                        <IconComponent size={11} className={item.iconColor} strokeWidth={2.4} />
                      </span>
                      <span className={`text-[8.5px] sm:text-[9.5px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-none ${item.badgeColor}`}>
                        {item.badge}
                      </span>
                      <span className="text-[11px] sm:text-xs font-black tracking-wide text-amber-300 uppercase">
                        {item.highlight}
                      </span>
                      <span className="text-[10px] sm:text-[11px] text-zinc-300 font-medium hidden sm:inline">
                        — {item.text}
                      </span>
                      <span className="text-zinc-600 mx-2 text-[10px]">✦</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* 2. Hero Banner (Aligned cleanly to Navbar max-w-7xl width) */}
      {activeTab === 'home' && (
        <div className="w-full bg-white">
          <div className="max-w-7xl mx-auto w-full">
            <div 
              className="relative w-full overflow-hidden mt-0 mb-3 md:mb-5 rounded-none text-white select-none group touch-pan-y"
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
            >
              {/* Fit to screen: 4:3 full-width on mobile (no cropping), full viewport height below header on desktop */}
              <div className="relative w-full aspect-[4/3] sm:aspect-auto sm:h-[calc(100svh-122px)] sm:min-h-[460px] sm:max-h-[760px] overflow-hidden">
                <div 
                  className="flex w-full h-full transition-transform duration-700 ease-in-out"
                  style={{ transform: `translateX(-${currentSlideIndex * 100}%)` }}
                >
                  {HERO_SLIDES.map((slide, idx) => (
                    <div key={idx} className="w-full shrink-0 h-full relative overflow-hidden flex items-center justify-center">
                      <img 
                        src={slide.image} 
                        alt={slide.line1} 
                        loading="eager"
                        decoding="async"
                        fetchPriority="high"
                        className="w-full h-full object-cover object-center" 
                      />
                      
                      {/* Gradient Overlay & Bottom-Left Mobile-Friendly Typography */}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent flex items-end justify-start p-4 sm:p-8 md:p-12 lg:p-16">
                        <div 
                          className={`flex flex-col items-start gap-0.5 sm:gap-1.5 transition-all duration-700 delay-100 transform ${
                            currentSlideIndex === idx 
                              ? 'opacity-100 translate-y-0 scale-100' 
                              : 'opacity-0 translate-y-6 scale-95 pointer-events-none'
                          }`}
                        >
                          <h1 className="text-2xl sm:text-5xl md:text-6xl lg:text-7xl font-display font-black leading-none tracking-tight text-white uppercase drop-shadow-lg text-left">
                            {slide.line1}
                          </h1>
                          
                          <h2 className={`text-xl sm:text-4xl md:text-5xl lg:text-6xl font-display font-black leading-tight tracking-tight uppercase bg-gradient-to-r ${slide.gradient} bg-clip-text text-transparent drop-shadow-2xl text-left`}>
                            {slide.line2}
                          </h2>

                          <button
                            type="button"
                            onClick={() => handleCategorySelect(null)}
                            className="cta !py-2 !px-4 sm:!py-3 sm:!px-6 !text-[11px] sm:!text-sm !shadow-[4px_4px_0_#fbc638] hover:!shadow-[6px_6px_0_#fbc638] !bg-red-600 mt-2 sm:mt-3"
                          >
                            <span className="span font-black tracking-wider">EXPLORE NOW</span>
                            <span className="second !w-6 sm:!w-8 !ml-3 sm:!ml-5">
                              <svg
                                className="w-6 h-3 sm:w-9 sm:h-4"
                                viewBox="0 0 66 43"
                                version="1.1"
                                xmlns="http://www.w3.org/2000/svg"
                              >
                                <g id="arrow" stroke="none" strokeWidth="1" fill="none" fillRule="evenodd">
                                  <path className="one" d="M40.1543933,3.89485454 L43.9763149,0.139296592 C44.1708311,-0.0518420739 44.4826329,-0.0518571125 44.6771675,0.139262789 L65.6916134,20.7848311 C66.0855801,21.1718824 66.0911863,21.8050225 65.704135,22.1989893 C65.7000188,22.2031791 65.6958657,22.2073326 65.6916762,22.2114492 L44.677098,42.8607841 C44.4825957,43.0519059 44.1708242,43.0519358 43.9762853,42.8608513 L40.1545186,39.1069479 C39.9575152,38.9134427 39.9546793,38.5968729 40.1481845,38.3998695 C40.1502893,38.3977268 40.1524132,38.395603 40.1545562,38.3934985 L56.9937789,21.8567812 C57.1908028,21.6632968 57.193672,21.3467273 57.0001876,21.1497035 C56.9980647,21.1475418 56.9959223,21.1453995 56.9937605,21.1432767 L40.1545208,4.60825197 C39.9574869,4.41477773 39.9546013,4.09820839 40.1480756,3.90117456 C40.1501626,3.89904911 40.1522686,3.89694235 40.1543933,3.89485454 Z" fill="#FFFFFF" />
                                  <path className="two" d="M20.1543933,3.89485454 L23.9763149,0.139296592 C24.1708311,-0.0518420739 24.4826329,-0.0518571125 24.6771675,0.139262789 L45.6916134,20.7848311 C46.0855801,21.1718824 46.0911863,21.8050225 45.704135,22.1989893 C45.7000188,22.2031791 45.6958657,22.2073326 45.6916762,22.2114492 L24.677098,42.8607841 C24.4825957,43.0519059 24.1708242,43.0519358 23.9762853,42.8608513 L20.1545186,39.1069479 C19.9575152,38.9134427 19.9546793,38.5968729 20.1481845,38.3998695 C20.1502893,38.3977268 20.1524132,38.395603 20.1545562,38.3934985 L36.9937789,21.8567812 C37.1908028,21.6632968 37.193672,21.3467273 37.0001876,21.1497035 C36.9980647,21.1475418 36.9959223,21.1453995 36.9937605,21.1432767 L20.1545208,4.60825197 C19.9574869,4.41477773 19.9546013,4.09820839 20.1480756,3.90117456 C20.1501626,3.89904911 20.1522686,3.89694235 20.1543933,3.89485454 Z" fill="#FFFFFF" />
                                  <path className="three" d="M0.154393339,3.89485454 L3.97631488,0.139296592 C4.17083111,-0.0518420739 4.48263286,-0.0518571125 4.67716753,0.139262789 L25.6916134,20.7848311 C26.0855801,21.1718824 26.0911863,21.8050225 25.704135,22.1989893 C25.7000188,22.2031791 25.6958657,22.2073326 25.6916762,22.2114492 L4.67709797,42.8607841 C4.48259567,43.0519059 4.17082418,43.0519358 3.97628526,42.8608513 L0.154518591,39.1069479 C-0.0424848215,38.9134427 -0.0453206733,38.5968729 0.148184538,38.3998695 C0.150289256,38.3977268 0.152413239,38.395603 0.154556228,38.3934985 L16.9937789,21.8567812 C17.1908028,21.6632968 17.193672,21.3467273 17.0001876,21.1497035 C16.9980647,21.1475418 16.9959223,21.1453995 16.9937605,21.1432767 L0.15452076,4.60825197 C-0.0425130651,4.41477773 -0.0453986756,4.09820839 0.148075568,3.90117456 C0.150162624,3.89904911 0.152268631,3.89694235 0.154393339,3.89485454 Z" fill="#FFFFFF" />
                                </g>
                              </svg>
                            </span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. Slidebar Categories Drawer - hidden on checkout */}
      <SidebarDrawer
        isOpen={sidebarOpen && activeTab !== 'checkout'}
        onClose={() => setSidebarOpen(false)}
        onSelectCategory={handleCategorySelect}
        onNavigateTab={(tab) => {
          if (tab === 'profile' && !isLoggedIn) {
            handleProfileClick();
            return;
          }
          setActiveTab(tab);
        }}
        isLoggedIn={isLoggedIn}
        userProfile={userProfile}
        onOpenAuth={() => setAuthModalOpen(true)}
        onLogout={handleLogout}
        categoriesList={categoriesList}
        onSelectPolaroid={handleOpenPolaroid}
        onAboutClick={handleOpenAbout}
        onTermsClick={handleOpenTerms}
        onShippingClick={handleOpenShipping}
        onRefundClick={handleOpenRefund}
        onCancelOrderClick={handleOpenCancelOrder}
        onPrivacyClick={handleOpenPrivacy}
        onOpenSplitNewArrivals={handleOpenSplitNewArrivals}
        onOpenSinglePosters={handleOpenSinglePostersCategories}
      />

      {/* 4. Content main container */}
      <main className={`flex-grow max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 ${activeTab === 'details' ? 'mt-1 sm:mt-2.5' : 'mt-2 sm:mt-4'}`}>
        <Suspense fallback={<div className="py-20"><BrandBuffer message="Loading Page..." /></div>}>
        
        {/* Active Product Details Inline View */}
        {activeTab === 'details' && selectedProduct && (
          <div>
            <ProductDetails
              product={selectedProduct}
              allProducts={catalogProducts.length > 0 ? catalogProducts : productsList}
              wishlist={wishlist}
              token={token}
              onAddToCart={handleAddToCart}
              onAddToWishlist={handleAddToWishlist}
              onBuyNow={handleBuyNow}
              onViewDetails={openProductDetails}
              onQuickAdd={setQuickAddProduct}
              onRefundClick={handleOpenRefund}
              onViewAllBestSellers={() => {
                setSearchQuery('');
                setSelectedCategory(null);
                setActiveTab('search');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              isWishlisted={wishlist.some((p) => (p.id || p._id) === (selectedProduct.id || selectedProduct._id))}
              storeSettings={storeSettings || undefined}
            />

            {/* Brand Footer on Product Page */}
            <div className="-mx-4 sm:-mx-6 lg:-mx-8 mt-12 border-t border-gray-100">
              <Footer 
                onAboutClick={handleOpenAbout}
                onTermsClick={handleOpenTerms}
                onShippingClick={handleOpenShipping}
                onRefundClick={handleOpenRefund}
                onCancelOrderClick={handleOpenCancelOrder}
                onPrivacyClick={handleOpenPrivacy}
                onOpenSplitNewArrivals={handleOpenSplitNewArrivals}
                onOpenSinglePosters={handleOpenSinglePosters}
                onCategoryClick={handleCategorySelect}
              />
            </div>
          </div>
        )}

        {/* Homepage View */}
        {activeTab === 'home' && (
          <div>
            {/* STUDIO DROPS / NEW ARRIVALS Section showing newly added products */}
            <div id="new-arrivals" className="mb-12 text-left select-none scroll-mt-24">
              <div className="flex items-center justify-between mb-4 border-b border-gray-150 pb-2">
                <h2 className="text-xl sm:text-2xl font-display font-black text-[#0e0d0d] tracking-tight uppercase">
                  STUDIO DROPS &amp; NEW ARRIVALS
                </h2>

                <div className="flex items-center gap-3">
                  <button
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedCategory(null);
                      setActiveTab('search');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="text-[#0e0d0d] font-bold text-xs sm:text-sm underline hover:text-black cursor-pointer uppercase tracking-wider"
                  >
                    EXPLORE
                  </button>
                </div>
              </div>

              <div ref={newArrivalsSliderRef}>
                {(() => {
                  const nonPolaroid = productsList.filter(p => !isPolaroidProduct(p));
                  const newArrivals = nonPolaroid.filter(p => p.new_arrival);
                  const listToRender = newArrivals.length > 0 ? newArrivals : nonPolaroid;

                  if (listToRender.length === 0 && loadingMore) {
                    return (
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-6">
                        {Array.from({ length: 10 }).map((_, i) => (
                          <div key={i} className="flex flex-col gap-2 animate-pulse">
                            <div className="aspect-square w-full bg-gray-100" />
                            <div className="h-8 w-full bg-gray-200/80" />
                            <div className="h-3 w-3/4 bg-gray-100" />
                            <div className="h-3 w-1/2 bg-gray-100" />
                          </div>
                        ))}
                      </div>
                    );
                  }

                  if (listToRender.length === 0) {
                    return (
                      <div className="w-full py-10 px-4 text-center bg-gray-50/80 rounded-2xl border border-dashed border-gray-200 flex flex-col items-center justify-center gap-1.5 my-2">
                        <Layers className="w-8 h-8 text-gray-400" strokeWidth={1.5} />
                        <p className="text-xs font-bold text-gray-800">No products added yet</p>
                        <p className="text-[11px] text-gray-500">Newly added 3D creations will appear right here automatically.</p>
                      </div>
                    );
                  }

                  const gridProducts = listToRender.slice(0, 9);
                  const openAllProducts = () => {
                    setSearchQuery('');
                    setSelectedCategory(null);
                    setActiveTab('search');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  };

                  return (
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-6 items-stretch">
                      {gridProducts.map((product, idx) => (
                        <div key={product.id || product._id || product.slug} className="h-full">
                          <ProductCard
                            product={product}
                            onAddToCart={handleAddToCart}
                            onBuyNow={handleBuyNow}
                            onAddToWishlist={handleAddToWishlist}
                            onViewDetails={openProductDetails}
                            onQuickAdd={setQuickAddProduct}
                            isWishlisted={wishlist.some((p) => (p.id || p._id) === (product.id || product._id))}
                            showQuickAdd={true}
                            priority={idx < 5}
                          />
                        </div>
                      ))}

                      {/* 10th Grid Slot: Card-Sized "More Products ->" Button */}
                      <button
                        type="button"
                        onClick={openAllProducts}
                        className="group bg-white cursor-pointer flex flex-col h-full select-none text-left p-0 border-0"
                        aria-label="Explore More Products"
                      >
                        <div className="relative aspect-square w-full overflow-hidden bg-gradient-to-br from-zinc-950 via-[#041E42] to-zinc-900 flex flex-col items-center justify-center p-4 text-center">
                          <span className="text-base sm:text-xl font-display font-black uppercase tracking-tight text-white leading-tight mb-3">
                            More Products
                          </span>
                          <div className="w-11 h-11 rounded-full bg-white text-black flex items-center justify-center shadow-lg group-hover:translate-x-1.5 transition-transform duration-300">
                            <ArrowRight size={20} strokeWidth={2.5} />
                          </div>
                        </div>
                        <div className="w-full py-2 bg-black group-hover:bg-zinc-800 text-white text-[10px] sm:text-xs font-black uppercase tracking-wider transition-colors my-1.5 rounded-none flex items-center justify-center gap-1.5">
                          <span>More Products</span>
                          <ArrowRight size={13} />
                        </div>
                        <div className="flex flex-col gap-0.5 px-0.5 mt-1">
                          <span className="text-[9px] sm:text-[10px] uppercase tracking-wider text-gray-400 font-medium">
                            All 3D Creations
                          </span>
                          <span className="text-xs sm:text-sm font-bold text-gray-900 group-hover:underline">
                            Browse Entire Store &rarr;
                          </span>
                        </div>
                      </button>
                    </div>
                  );
                })()}
              </div>
            </div>

            {/* 3-Column Animated GIF Categories Section below Studio Drops & New Arrivals */}
            <section className="mb-12 text-left select-none">
              <div className="flex items-center justify-between mb-4 border-b border-gray-150 pb-2">
                <h2 className="text-xl sm:text-2xl font-display font-black text-[#0e0d0d] tracking-tight uppercase">
                  SHOP BY CATEGORY
                </h2>
                <button
                  type="button"
                  onClick={() => handleCategorySelect(null)}
                  className="text-[#0e0d0d] font-bold text-xs sm:text-sm underline hover:text-black cursor-pointer uppercase tracking-wider"
                >
                  VIEW ALL
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2.5 sm:gap-5">
                {HOME_GIF_CATEGORIES.map((cat) => (
                  <button
                    key={cat.category}
                    type="button"
                    onClick={() => handleCategorySelect(cat.category)}
                    className="group relative aspect-square sm:aspect-[4/3] w-full overflow-hidden bg-zinc-950 border border-gray-200 cursor-pointer text-left p-0 rounded-none shadow-xs hover:shadow-lg transition-all"
                    aria-label={`Browse ${cat.title}`}
                  >
                    <img
                      src={cat.gif}
                      alt={cat.title}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent pointer-events-none" />
                    <div className="absolute inset-x-1.5 bottom-1.5 sm:inset-x-3 sm:bottom-3 flex items-end justify-between gap-1">
                      <span className="inline-flex items-center gap-1 sm:gap-1.5 px-2 py-1 sm:px-3 sm:py-1.5 bg-white group-hover:bg-amber-400 text-black text-[9px] sm:text-xs font-black uppercase tracking-wider rounded-none shadow-md transition-colors leading-none">
                        <span className="truncate">{cat.title}</span>
                        <ArrowRight size={11} className="shrink-0 group-hover:translate-x-0.5 transition-transform" />
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </section>

            {/* Authentic Customer Reviews & Social Proof */}
            <div className="-mx-4 sm:-mx-6 lg:-mx-8">
              <CustomerReviews />
            </div>

            {/* Brand Footer */}
            <div className="-mx-4 sm:-mx-6 lg:-mx-8 mt-12 border-t border-gray-100">
              <Footer 
                onAboutClick={handleOpenAbout}
                onTermsClick={handleOpenTerms}
                onShippingClick={handleOpenShipping}
                onRefundClick={handleOpenRefund}
                onCancelOrderClick={handleOpenCancelOrder}
                onPrivacyClick={handleOpenPrivacy}
                onOpenSplitNewArrivals={handleOpenSplitNewArrivals}
                onOpenSinglePosters={handleOpenSinglePostersCategories}
                onCategoryClick={handleCategorySelect}
              />
            </div>
          </div>
        )}

        {/* Dedicated Category Page View ("Second Page for Anime and all categories") */}
        {activeTab === 'category_page' && (
          <div className="animate-in fade-in duration-200 text-left">
            {/* Top Back Navigation Button */}
            <button
              onClick={() => {
                setActiveTab('home');
                setSelectedCategory(null);
                if (catalogProducts.length > 0) {
                  setProductsList(catalogProducts);
                  setSkip(catalogProducts.length);
                } else {
                  fetchPage(0, true);
                }
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-2 text-xs font-bold text-gray-600 hover:text-gray-950 mb-2.5 sm:mb-3 bg-gray-100 hover:bg-gray-200 px-3 py-1.5 rounded-full transition-all cursor-pointer"
            >
              <span>←</span>
              <span>Back to Home</span>
            </button>

            {/* Filtered Product Cards Grid */}
            {categoryProducts.length === 0 && loadingMore ? (
              <div className="py-12">
                <BrandBuffer size="lg" message={`Buffering ${selectedCategory || 'Products'}...`} />
              </div>
            ) : categoryProducts.length === 0 && !loadingMore ? (
              <div className="text-center py-10 bg-white rounded-2xl border border-gray-100">
                <p className="text-xs text-gray-500 font-semibold">No products found in "{selectedCategory || 'All Products'}".</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5 md:gap-6">
                {categoryProducts.map((product) => (
                  <ProductCard
                    key={product.id || product._id || product.slug}
                    product={product}
                    onAddToCart={handleAddToCart}
                    onBuyNow={handleBuyNow}
                    onAddToWishlist={handleAddToWishlist}
                    onViewDetails={openProductDetails}
                    onQuickAdd={setQuickAddProduct}
                    isWishlisted={wishlist.some((p) => (p.id || p._id) === (product.id || product._id))}
                  />
                ))}
              </div>
            )}

            {/* Load More Button for Category View */}
            {hasMore && categoryProducts.length > 0 && (
              <div className="flex flex-col items-center justify-center mt-10 mb-4 gap-2.5">
                <button
                  type="button"
                  onClick={handleLoadMore}
                  disabled={loadingMore}
                  className="group inline-flex items-center justify-center gap-2.5 px-8 py-3.5 rounded-full bg-black hover:bg-zinc-800 text-white font-black text-xs sm:text-sm uppercase tracking-wider transition-all duration-300 shadow-md hover:shadow-lg active:scale-95 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed border-0"
                  style={{ border: 0 }}
                >
                  {loadingMore ? (
                    <div className="flex items-center gap-2">
                      <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Loading More...</span>
                    </div>
                  ) : (
                    <>
                      <span>Load More 3D Logos</span>
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400 group-hover:scale-125 transition-transform" />
                    </>
                  )}
                </button>
                <span className="text-[11px] text-gray-500 font-semibold tracking-wide">
                  Showing {categoryProducts.length} 3D logos
                </span>
              </div>
            )}

            {/* Brand Footer */}
            <div className="-mx-4 sm:-mx-6 lg:-mx-8 mt-12 border-t border-gray-100">
              <Footer 
                onAboutClick={handleOpenAbout}
                onTermsClick={handleOpenTerms}
                onShippingClick={handleOpenShipping}
                onRefundClick={handleOpenRefund}
                onCancelOrderClick={handleOpenCancelOrder}
                onPrivacyClick={handleOpenPrivacy}
                onOpenSplitNewArrivals={handleOpenSplitNewArrivals}
                onOpenSinglePosters={handleOpenSinglePostersCategories}
                onCategoryClick={handleCategorySelect}
              />
            </div>
          </div>
        )}

        {/* Dedicated Single Posters Categories View */}
        {activeTab === 'single_posters_categories' && (
          <div className="animate-in fade-in duration-200 text-left">
            <SinglePostersPage 
              products={productsList}
              wishlist={wishlist}
              onNavigateHome={() => {
                setActiveTab('home');
                setSelectedCategory(null);
                setSelectedProduct(null);
                window.scrollTo({ top: 0, behavior: 'smooth' });
                try {
                  window.history.pushState({}, '', '/');
                } catch (e) {}
              }}
              onCategorySelect={handleCategorySelect}
              onAddToCart={handleAddToCart}
              onBuyNow={handleBuyNow}
              onAddToWishlist={handleAddToWishlist}
              onViewDetails={openProductDetails}
              onQuickAdd={setQuickAddProduct}
              onLoadMore={handleLoadMore}
              hasMore={hasMore}
              loadingMore={loadingMore}
              onAboutClick={handleOpenAbout}
              onTermsClick={handleOpenTerms}
              onShippingClick={handleOpenShipping}
              onRefundClick={handleOpenRefund}
              onCancelOrderClick={handleOpenCancelOrder}
              onPrivacyClick={handleOpenPrivacy}
              onOpenSplitNewArrivals={handleOpenSplitNewArrivals}
              onOpenSinglePosters={handleOpenSinglePostersCategories}
            />
          </div>
        )}

        {/* Dedicated About Us Page View */}
        {activeTab === 'about' && (
          <div className="-mx-4 sm:-mx-6 lg:-mx-8 -mt-6 animate-in fade-in duration-300">
            <AboutUsPage 
              onNavigateHome={() => {
                setActiveTab('home');
                setSelectedCategory(null);
                setSelectedProduct(null);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onExploreProducts={() => {
                setActiveTab('home');
                setSelectedCategory(null);
                setSelectedProduct(null);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
            {/* Brand Footer */}
            <div className="border-t border-zinc-900">
              <Footer 
                onAboutClick={handleOpenAbout}
                onTermsClick={handleOpenTerms}
                onShippingClick={handleOpenShipping}
                onRefundClick={handleOpenRefund}
                onCancelOrderClick={handleOpenCancelOrder}
                onPrivacyClick={handleOpenPrivacy}
                onOpenSplitNewArrivals={handleOpenSplitNewArrivals}
                onOpenSinglePosters={handleOpenSinglePostersCategories}
                onCategoryClick={handleCategorySelect}
              />
            </div>
          </div>
        )}

        {/* Dedicated Terms of Service Page View */}
        {activeTab === 'terms' && (
          <div className="-mx-4 sm:-mx-6 lg:-mx-8 -mt-6 animate-in fade-in duration-300">
            <TermsOfServicePage 
              onNavigateHome={() => {
                setActiveTab('home');
                setSelectedCategory(null);
                setSelectedProduct(null);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
            {/* Brand Footer */}
            <div className="border-t border-zinc-900">
              <Footer 
                onAboutClick={handleOpenAbout}
                onTermsClick={handleOpenTerms}
                onShippingClick={handleOpenShipping}
                onRefundClick={handleOpenRefund}
                onCancelOrderClick={handleOpenCancelOrder}
                onPrivacyClick={handleOpenPrivacy}
                onOpenSplitNewArrivals={handleOpenSplitNewArrivals}
                onOpenSinglePosters={handleOpenSinglePostersCategories}
                onCategoryClick={handleCategorySelect}
              />
            </div>
          </div>
        )}

        {/* Dedicated Shipping Policy Page View */}
        {activeTab === 'shipping' && (
          <div className="-mx-4 sm:-mx-6 lg:-mx-8 -mt-6 animate-in fade-in duration-300">
            <ShippingPolicyPage 
              storeSettings={storeSettings || undefined}
              onNavigateHome={() => {
                setActiveTab('home');
                setSelectedCategory(null);
                setSelectedProduct(null);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onExploreProducts={() => {
                setActiveTab('home');
                setSelectedCategory(null);
                setSelectedProduct(null);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
            {/* Brand Footer */}
            <div className="border-t border-zinc-900">
              <Footer 
                onAboutClick={handleOpenAbout}
                onTermsClick={handleOpenTerms}
                onShippingClick={handleOpenShipping}
                onRefundClick={handleOpenRefund}
                onCancelOrderClick={handleOpenCancelOrder}
                onPrivacyClick={handleOpenPrivacy}
                onOpenSplitNewArrivals={handleOpenSplitNewArrivals}
                onOpenSinglePosters={handleOpenSinglePostersCategories}
                onCategoryClick={handleCategorySelect}
              />
            </div>
          </div>
        )}

        {/* Dedicated Refund Policy Page View */}
        {activeTab === 'refund' && (
          <div className="-mx-4 sm:-mx-6 lg:-mx-8 -mt-6 animate-in fade-in duration-300">
            <RefundPolicyPage 
              onNavigateHome={() => {
                setActiveTab('home');
                setSelectedCategory(null);
                setSelectedProduct(null);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onExploreProducts={() => {
                setActiveTab('home');
                setSelectedCategory(null);
                setSelectedProduct(null);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
            {/* Brand Footer */}
            <div className="border-t border-zinc-900">
              <Footer 
                onAboutClick={handleOpenAbout}
                onTermsClick={handleOpenTerms}
                onShippingClick={handleOpenShipping}
                onRefundClick={handleOpenRefund}
                onCancelOrderClick={handleOpenCancelOrder}
                onPrivacyClick={handleOpenPrivacy}
              />
            </div>
          </div>
        )}

        {/* Dedicated Cancel Order Page View */}
        {activeTab === 'cancel_order' && (
          <div className="-mx-4 sm:-mx-6 lg:-mx-8 -mt-6 animate-in fade-in duration-300">
            <CancelOrderPage 
              onNavigateHome={() => {
                setActiveTab('home');
                setSelectedCategory(null);
                setSelectedProduct(null);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onExploreProducts={() => {
                setActiveTab('home');
                setSelectedCategory(null);
                setSelectedProduct(null);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onNavigateOrders={() => {
                if (isLoggedIn) {
                  setActiveTab('profile');
                } else {
                  setAuthModalOpen(true);
                }
                setSelectedCategory(null);
                setSelectedProduct(null);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
            {/* Brand Footer */}
            <div className="border-t border-zinc-900">
              <Footer 
                onAboutClick={handleOpenAbout}
                onTermsClick={handleOpenTerms}
                onShippingClick={handleOpenShipping}
                onRefundClick={handleOpenRefund}
                onCancelOrderClick={handleOpenCancelOrder}
                onPrivacyClick={handleOpenPrivacy}
                onOpenSplitNewArrivals={handleOpenSplitNewArrivals}
                onOpenSinglePosters={handleOpenSinglePostersCategories}
                onCategoryClick={handleCategorySelect}
              />
            </div>
          </div>
        )}

        {/* Dedicated Privacy Policy Page View */}
        {activeTab === 'privacy' && (
          <div className="-mx-4 sm:-mx-6 lg:-mx-8 -mt-6 animate-in fade-in duration-300">
            <PrivacyPolicyPage 
              onNavigateHome={() => {
                setActiveTab('home');
                setSelectedCategory(null);
                setSelectedProduct(null);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onExploreProducts={() => {
                setActiveTab('home');
                setSelectedCategory(null);
                setSelectedProduct(null);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
            {/* Brand Footer */}
            <div className="border-t border-zinc-900">
              <Footer 
                onAboutClick={handleOpenAbout}
                onTermsClick={handleOpenTerms}
                onShippingClick={handleOpenShipping}
                onRefundClick={handleOpenRefund}
                onCancelOrderClick={handleOpenCancelOrder}
                onPrivacyClick={handleOpenPrivacy}
                onOpenSplitNewArrivals={handleOpenSplitNewArrivals}
                onOpenSinglePosters={handleOpenSinglePostersCategories}
                onCategoryClick={handleCategorySelect}
              />
            </div>
          </div>
        )}

        {/* Search Tab View */}
        {activeTab === 'search' && (
          <div className="animate-in fade-in duration-200">
            <h2 className="text-xl font-display font-black mb-4">Discovery</h2>
            <div className="relative mb-6">
              <input
                type="text"
                autoFocus
                placeholder="Search premium 3D logos, wall art, fine art frames..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-white border border-gray-250 text-xs font-medium px-4 py-3 rounded-2xl focus:outline-none focus:ring-1 focus:ring-brand-500"
              />
              {searchQuery && (
                <button 
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-450 hover:text-gray-700"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {productsList.length === 0 && loadingMore ? (
              <div className="py-16">
                <BrandBuffer size="md" message="Searching Banaokuch3D 3D logos..." />
              </div>
            ) : productsList.length === 0 && !loadingMore ? (
              <div className="text-center py-12 bg-white rounded-3xl border border-gray-100">
                <p className="text-xs text-gray-555 font-semibold">No results match your search term.</p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6 md:gap-8">
                  {productsList.map((product) => (
                    <ProductCard
                      key={product.id || product._id || product.slug}
                      product={product}
                      onAddToCart={handleAddToCart}
                      onBuyNow={handleBuyNow}
                      onAddToWishlist={handleAddToWishlist}
                      onViewDetails={openProductDetails}
                      onQuickAdd={setQuickAddProduct}
                      isWishlisted={wishlist.some((p) => (p.id || p._id) === (product.id || product._id))}
                    />
                  ))}
                </div>

                {/* Load More Button for Search View */}
                {hasMore && (
                  <div className="flex flex-col items-center justify-center mt-10 mb-4 gap-2.5">
                    <button
                      type="button"
                      onClick={handleLoadMore}
                      disabled={loadingMore}
                      className="group inline-flex items-center justify-center gap-2.5 px-8 py-3.5 rounded-full bg-black hover:bg-zinc-800 text-white font-black text-xs sm:text-sm uppercase tracking-wider transition-all duration-300 shadow-md hover:shadow-lg active:scale-95 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed border-0"
                      style={{ border: 0 }}
                    >
                      {loadingMore ? (
                        <div className="flex items-center gap-2">
                          <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          <span>Loading More...</span>
                        </div>
                      ) : (
                        <>
                          <span>Load More Results</span>
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-400 group-hover:scale-125 transition-transform" />
                        </>
                      )}
                    </button>
                    <span className="text-[11px] text-gray-500 font-semibold tracking-wide">
                      Showing {productsList.length} results
                    </span>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Wishlist View */}
        {activeTab === 'wishlist' && (
          <div className="animate-in fade-in duration-200">
            <h2 className="text-xl font-display font-black mb-4">Your Wishlist</h2>
            {wishlist.length === 0 ? (
              <div className="text-center py-16 bg-white rounded-3xl border border-gray-150">
                <Heart size={28} className="mx-auto text-gray-300 mb-2" />
                <p className="text-xs text-gray-500 font-semibold">Your wishlist is empty. Tap the heart icon on creations to add them.</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6 md:gap-8">
                {wishlist.map((product) => (
                  <ProductCard
                    key={product.id || product._id || product.slug}
                    product={product}
                    onAddToCart={handleAddToCart}
                    onBuyNow={handleBuyNow}
                    onAddToWishlist={handleAddToWishlist}
                    onViewDetails={openProductDetails}
                    onQuickAdd={setQuickAddProduct}
                    isWishlisted={true}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Shopping Cart View */}
        {activeTab === 'cart' && (() => {
          const calculatedCart = calculateCartItems(cart);
          const groupedCart = groupCalculatedCartItems(calculatedCart);
          const cartOffer = getAppliedCartPricing(calculatedCart, appliedCartCoupon);
          const availableOfferPercent = getCheckoutOfferPercent(calculatedCart);

          return (
            <div className="animate-in fade-in duration-200">
              <h2 className="text-xl font-display font-black mb-4 text-left">Shopping Cart</h2>
              
              {cart.length === 0 ? (
                <div className="text-center py-16 bg-white rounded-3xl border border-gray-150">
                  <ShoppingBag size={32} className="mx-auto text-gray-300 mb-2" />
                  <p className="text-xs text-gray-500 font-semibold">Your shopping cart is empty.</p>
                </div>
              ) : (
                <div className="flex flex-col lg:flex-row gap-6 items-start">
                  {/* Cart Items List */}
                  <div className="flex-1 w-full flex flex-col gap-3">
                    {groupedCart.map((group) => {
                      const itemOffer = getGroupCouponOffer(group, appliedCartCoupon);
                      const handleOpenFromCart = () => {
                        const targetId = group.sample_item.id || group.sample_item._id;
                        const canonical = productsList.find(
                          (p) => (p.id || p._id) === targetId || (group.sample_item.slug && p.slug === group.sample_item.slug)
                        );
                        openProductDetails(canonical || group.sample_item);
                      };
                      return (
                      <div key={group.group_id} className="flex items-center gap-3 sm:gap-4 bg-white border border-gray-150 p-3.5 sm:p-4 rounded-2xl shadow-2xs hover:border-gray-250 transition-all">
                        <button
                          type="button"
                          onClick={handleOpenFromCart}
                          className="w-14 h-14 sm:w-16 sm:h-16 bg-gray-50 overflow-hidden rounded-xl shrink-0 cursor-pointer hover:opacity-85 transition-opacity"
                          title={`View ${group.title}`}
                        >
                          <ProductMedia src={group.thumbnail} alt={group.title} mode="thumb" className="w-full h-full object-cover" />
                        </button>
                        <div className="flex-grow min-w-0 text-left">
                          <a
                            href={`/product/${group.sample_item.slug || group.sample_item.id || group.sample_item._id || ''}`}
                            onClick={(e) => {
                              e.preventDefault();
                              handleOpenFromCart();
                            }}
                            className="text-xs sm:text-sm font-bold text-gray-900 truncate block hover:underline cursor-pointer"
                          >
                            {group.title}
                          </a>
                          {group.selected_size && (
                            <span className="text-[10px] font-semibold text-gray-500 block mt-0.5">Size: {group.selected_size}</span>
                          )}
                          {group.custom_text && (
                            <span className="text-[10px] font-semibold text-teal-700 block mt-0.5 truncate">Name(s): {group.custom_text}</span>
                          )}
                          <div className="flex items-center gap-2 mt-1 flex-wrap">
                            {group.is_free ? (
                              <>
                                <span className="text-xs text-gray-400 line-through">₹{group.original_unit_price.toLocaleString('en-IN')}</span>
                                <span className="text-xs font-black text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                                  ₹0 FREE ({group.offer_applied || 'Offer Applied'})
                                </span>
                              </>
                            ) : itemOffer.hasOfferApplied ? (
                              <>
                                <span className="text-xs font-black text-emerald-700">₹{itemOffer.offeredTotalPrice.toLocaleString('en-IN')}</span>
                                <span className="text-[11px] text-gray-400 line-through">₹{group.total_final_price.toLocaleString('en-IN')}</span>
                                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-full">
                                  {cartOffer.appliedCode}
                                </span>
                              </>
                            ) : (
                              <span className="text-xs text-brand-600 font-bold">₹{group.total_final_price.toLocaleString('en-IN')}</span>
                            )}
                          </div>
                        </div>

                        {/* Interactive Quantity Controls (- QTY +) */}
                        <div className="flex items-center border border-gray-200 rounded-xl overflow-hidden bg-gray-50 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleDecreaseGroupQuantity(group)}
                            className="px-2.5 py-1 text-gray-600 hover:bg-gray-200 hover:text-black transition-colors font-bold text-xs sm:text-sm cursor-pointer select-none"
                            title="Decrease quantity"
                          >
                            -
                          </button>
                          <span className="px-2 py-1 text-xs font-black text-gray-900 min-w-[20px] text-center select-none">
                            {group.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleIncreaseGroupQuantity(group)}
                            className="px-2.5 py-1 text-gray-600 hover:bg-gray-200 hover:text-black transition-colors font-bold text-xs sm:text-sm cursor-pointer select-none"
                            title="Increase quantity"
                          >
                            +
                          </button>
                        </div>

                        <button 
                          type="button"
                          onClick={() => handleRemoveGroup(group)}
                          className="p-1.5 text-gray-400 hover:text-red-500 transition-colors rounded-lg hover:bg-red-50 shrink-0 cursor-pointer"
                          title="Remove item group"
                        >
                          <X size={16} />
                        </button>
                      </div>
                      );
                    })}
                  </div>

                  {/* Summary Sidebar */}
                  <div className="w-full lg:w-80 shrink-0 bg-gray-50 border border-gray-200 p-5 rounded-2xl flex flex-col gap-3 text-left">
                    {cartOffer.valid && cartOffer.discountAmount > 0 ? (
                      <div className="flex items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 text-xs">
                        <span className="font-bold text-emerald-800">
                          <span className="font-mono font-black">{cartOffer.appliedCode}</span> applied (-₹{cartOffer.discountAmount.toLocaleString('en-IN')})
                        </span>
                        <button
                          type="button"
                          onClick={() => setAppliedCartCoupon(null)}
                          className="text-[11px] font-bold text-red-600 hover:text-red-700 cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-2 bg-white border border-dashed border-gray-300 rounded-xl px-3 py-2 text-xs">
                        <span className="text-[11px] font-semibold text-gray-700">
                          Extra {availableOfferPercent}% off online (<span className="font-mono font-black">PREPAID15</span>)
                        </span>
                        <button
                          type="button"
                          onClick={() => setAppliedCartCoupon('PREPAID15')}
                          className="text-[10px] font-black uppercase px-2.5 py-1 rounded-lg bg-gray-950 text-white hover:bg-gray-800 cursor-pointer"
                        >
                          Apply
                        </button>
                      </div>
                    )}

                    <div className="flex justify-between items-center text-sm font-black">
                      <span className="text-gray-900">Total ({cart.length} {cart.length === 1 ? 'item' : 'items'})</span>
                      <div className="text-right">
                        {cartOffer.discountAmount > 0 && (
                          <span className="text-xs text-gray-400 line-through font-semibold mr-2">
                            ₹{cartOffer.subtotal.toLocaleString('en-IN')}
                          </span>
                        )}
                        <span className={`text-base ${cartOffer.discountAmount > 0 ? 'text-emerald-700' : 'text-brand-600'}`}>
                          ₹{cartOffer.finalSubtotal.toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>
                    <button 
                      onClick={handleCheckout}
                      className="w-full py-3 bg-[#041E42] text-white rounded-xl text-xs font-black tracking-wider uppercase hover:bg-[#082a56] transition-all shadow-md cursor-pointer"
                    >
                      Proceed to Checkout
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })()}

        {/* Profile / Account Details Dashboard */}
        {activeTab === 'profile' && isLoggedIn && userProfile && (
          <div className="animate-in fade-in duration-200 text-left">
            <h2 className="text-xl font-display font-black mb-4">
              Profile
            </h2>

            <div className="flex flex-col gap-5">
              
              {/* Profile Header */}
              <div className="bg-[#faf9f6] p-6 rounded-3xl flex items-center gap-4">
                <div className="w-14 h-14 rounded-full bg-white flex items-center justify-center text-gray-900 border border-gray-100">
                  <span className="font-display font-black text-sm select-none">
                    {(userProfile.name?.trim() || 'Guest').substring(0, 2).toUpperCase()}
                  </span>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-gray-900 leading-tight">{userProfile.name?.trim() || 'Guest'}</h3>
                  <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wider block mt-0.5">
                    {userProfile.name?.trim() ? 'Premium Member' : 'Guest Member'}
                  </span>
                </div>
              </div>

              {/* Editing Form */}
              {isEditingProfile ? (
                <form 
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!token) return;
                    try {
                      const updatedUser = await updateUserProfile(token, { name: editName, email: editEmail, manual_name_update: true });
                      setUserProfile(updatedUser);
                      setIsEditingProfile(false);
                      localStorage.setItem('bk3d_user', JSON.stringify(updatedUser));
                      showToast("🎉 Profile updated successfully!");
                    } catch (err: any) {
                      showToast(err.message || "Failed to update profile", "info");
                    }
                  }}
                  className="bg-[#faf9f6] p-6 rounded-3xl flex flex-col gap-4 animate-in fade-in duration-200"
                >
                  <div className="flex flex-col gap-1">
                    <label className="text-[9px] uppercase font-bold text-gray-400">Name</label>
                    <input 
                      type="text" 
                      required 
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full bg-white border border-gray-200 text-xs font-semibold px-3 py-2 rounded-xl focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[9px] uppercase font-bold text-gray-400">Email</label>
                    <input 
                      type="email" 
                      required 
                      value={editEmail}
                      onChange={(e) => setEditEmail(e.target.value)}
                      className="w-full bg-white border border-gray-200 text-xs font-semibold px-3 py-2 rounded-xl focus:outline-none"
                    />
                  </div>

                  <div className="flex gap-2.5 mt-2">
                    <button 
                      type="button" 
                      onClick={() => {
                        setEditName(userProfile.name || '');
                        setEditEmail(userProfile.email || '');
                        setIsEditingProfile(false);
                      }}
                      className="flex-1 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-gray-600 hover:bg-gray-50"
                    >
                      Cancel
                    </button>
                    <button 
                      type="submit" 
                      className="flex-1 py-2.5 bg-gray-950 hover:bg-gray-855 text-white rounded-xl text-xs font-bold"
                    >
                      Save Changes
                    </button>
                  </div>
                </form>
              ) : (
                <div className="bg-[#faf9f6] p-6 rounded-3xl flex flex-col gap-4">
                  {userProfile.email && (
                    <div className="flex flex-col">
                      <span className="text-[9px] uppercase font-bold text-gray-400">Email Address</span>
                      <span className="text-xs font-semibold text-gray-900">{userProfile.email}</span>
                    </div>
                  )}
                  <div className="flex flex-col">
                    <span className="text-[9px] uppercase font-bold text-gray-400">Phone Number</span>
                    <span className="text-xs font-semibold text-gray-900">{userProfile.phone}</span>
                  </div>

                  <div className="flex gap-2.5 pt-2 mt-1">
                    <button 
                      onClick={() => {
                        setIsEditingProfile(true);
                      }}
                      className="flex-1 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-gray-650 hover:bg-gray-50 text-center"
                    >
                      Edit Details
                    </button>
                    <button 
                      onClick={handleLogout}
                      className="flex-1 py-2.5 border border-red-200 text-red-600 rounded-xl text-xs font-semibold hover:bg-red-50 text-center"
                    >
                      Sign Out
                    </button>
                  </div>
                </div>
              )}

              {/* Order History */}
              <div className="mt-2 text-left">
                <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3 select-none">Order History</h3>
                {(() => {
                  const visibleOrders = orderHistory.filter((ord) => {
                    const isPendingOnline =
                      ord.status === 'Pending Payment' ||
                      (ord.payment_status === 'pending' && ord.payment_method !== 'Cash on Delivery');
                    return !isPendingOnline;
                  });
                  if (visibleOrders.length === 0) {
                    return (
                      <div className="bg-[#faf9f6] p-6 rounded-3xl text-center border border-dashed border-gray-200">
                        <span className="text-xs text-gray-500 font-semibold">No previous orders found.</span>
                      </div>
                    );
                  }
                  return (
                    <div className="flex flex-col gap-3">
                      {visibleOrders.map((order, idx) => {
                        const isCod = order.payment_method === 'Cash on Delivery';
                        const totalText = Number(order.grandTotal || 0).toLocaleString('en-IN');
                        return (
                          <div key={order.orderId || idx} className="bg-white border border-gray-150 p-4.5 rounded-3xl flex flex-col gap-3">
                            <div className="flex justify-between items-start gap-2">
                              <div className="min-w-0 flex-grow text-left">
                                <span className="text-[9px] font-black text-black uppercase block">Order #{order.orderId}</span>
                                <h4 className="text-xs font-black text-black mt-1 truncate pr-2">
                                  {order.items.map((it: any) => it.title).join(', ')}
                                </h4>
                                <span className="text-[8px] font-semibold text-gray-500 block mt-0.5">{order.date}</span>
                              </div>
                              <div className="text-right shrink-0">
                                <span className="text-xs font-black text-black block">₹{totalText}</span>
                                <span className={`text-[9px] font-extrabold uppercase tracking-wide block mt-0.5 ${isCod ? 'text-amber-700' : 'text-emerald-700'}`}>
                                  {isCod ? 'COD' : 'Total Paid'}
                                </span>
                              </div>
                            </div>

                            {/* Customer phone and address details */}
                            {(order.phone || order.address || order.tracking_id) && (
                              <div className="text-[9.5px] border-t border-gray-100 pt-2 flex flex-col gap-1 text-black font-semibold">
                                {order.tracking_id && (
                                  <div className="flex items-center gap-1.5 text-blue-900 bg-blue-50 border border-blue-100 px-2 py-1 rounded-lg">
                                    <span>🚚 Tracking ID:</span>
                                    <span className="font-mono font-bold">{order.tracking_id}</span>
                                  </div>
                                )}
                                {order.phone && (
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-gray-500 font-bold">Mobile:</span>
                                    <span>{order.phone}</span>
                                  </div>
                                )}
                                {order.address && (
                                  <div className="flex items-start gap-1.5">
                                    <span className="text-gray-500 font-bold">Address:</span>
                                    <span className="leading-normal">{order.address}</span>
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Order confirmation / fulfillment status */}
                            <div className="border-t border-gray-100 pt-2.5 flex flex-wrap items-center justify-between gap-2">
                              <span className={`text-[9px] font-black px-2.5 py-1 rounded-full border ${isCod ? 'text-amber-800 bg-amber-50 border-amber-200' : 'text-emerald-700 bg-emerald-50 border-emerald-200'}`}>
                                {isCod ? `Cash on Delivery · ₹${totalText}` : `Total Paid · ₹${totalText}`}
                              </span>
                              {order.status === 'Processing' ? (
                                <span className="text-[9px] font-black text-green-700 bg-green-50 border border-green-200 px-2.5 py-1 rounded-full flex items-center gap-1">
                                  <span>💬</span>
                                  <span>Tracking details will be shared on WhatsApp</span>
                                </span>
                              ) : (
                                <span className="text-[9px] font-black text-blue-700 bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-full uppercase">
                                  {order.status}
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        )}

        {/* Checkout Delivery details view */}
        {activeTab === 'checkout' && (
          <CheckoutForm
            cart={buyNowItems ? buyNowItems : cart}
            token={token}
            initialName={userProfile?.name || ''}
            initialEmail={userProfile?.email || ''}
            initialPhone={userProfile?.phone || ''}
            initialSavedAddress={(() => {
              if (userProfile?.saved_address) return userProfile.saved_address;
              const lastOrder = orderHistory?.[0];
              if (!lastOrder?.address) return null;
              const match = lastOrder.address.match(/^(.*),\s*([^,]+),\s*([^-]+?)\s*-\s*(\d{6})$/);
              if (match) {
                return {
                  name: userProfile?.name || '',
                  email: userProfile?.email || '',
                  phone: lastOrder.phone || userProfile?.phone || '',
                  address: match[1].trim(),
                  city: match[2].trim(),
                  stateVal: match[3].trim(),
                  pinCode: match[4].trim()
                };
              }
              return {
                name: userProfile?.name || '',
                email: userProfile?.email || '',
                phone: lastOrder.phone || userProfile?.phone || '',
                address: lastOrder.address
              };
            })()}
            onBack={() => {
              const wasBuyNow = !!buyNowItems;
              setBuyNowItems(null);
              setActiveTab(wasBuyNow ? 'home' : 'cart');
            }}
            onRemoveItem={handleRemoveFromCheckout}
            onSyncCart={(newItems) => {
              if (buyNowItems) {
                if (newItems.length === 0) {
                  setBuyNowItems(null);
                  setActiveTab('home');
                } else {
                  setBuyNowItems(newItems);
                }
              } else {
                syncCartChanges(newItems);
              }
            }}
            storeSettings={storeSettings || undefined}
            onSubmit={async (details) => {
              // Automatically save user profile name (if not manually set in profile), email, and delivery address
              if (token && (details.savedAddress || (details.name && details.name.trim()))) {
                const currentName = userProfile?.name?.trim() || '';
                const isPlaceholderName = !currentName || ['guest', 'user', 'customer'].includes(currentName.toLowerCase());
                const canAutoUpdateName = !userProfile?.name_set_manually && (
                  isPlaceholderName ||
                  userProfile?.name_source === 'whatsapp' ||
                  userProfile?.name_source === 'order' ||
                  userProfile?.name_set_manually === false
                );
                const shouldUpdateName = Boolean(details.name?.trim() && canAutoUpdateName);
                try {
                  const updatedUser = await updateUserProfile(token, {
                    name: shouldUpdateName ? details.name.trim() : undefined,
                    email: details.email?.trim() || userProfile?.email || undefined,
                    saved_address: details.savedAddress,
                    manual_name_update: false
                  });
                  if (updatedUser) {
                    setUserProfile(updatedUser);
                    localStorage.setItem('bk3d_user', JSON.stringify(updatedUser));
                  }
                } catch (e) {
                  console.error("Auto update user profile/address from checkout failed:", e);
                }
              }

              const checkoutCart = buyNowItems ? buyNowItems : cart;
              const calculatedCheckoutCart = calculateCartItems(checkoutCart);
              const orderId = details.paymentDetails?.order_id || `PO-${Math.floor(100000 + Math.random() * 900000)}`;
              const rawSubtotal = calculatedCheckoutCart.reduce((sum, item) => sum + item.final_price, 0);
              const couponDiscount = details.couponDiscount && details.couponDiscount > 0 ? Math.min(rawSubtotal, details.couponDiscount) : 0;
              const subtotal = Math.max(0, rawSubtotal - couponDiscount);
              const threshold = storeSettings?.delivery_charge_threshold ?? 999;
              const charge = storeSettings?.delivery_charge ?? 70;
              const codFee = storeSettings?.cod_fee ?? 40;
              const shippingCost = subtotal >= threshold ? 0 : charge;
              const codFeeCost = details.paymentMethod === 'Cash on Delivery' ? codFee : 0;
              const grandTotal = subtotal + shippingCost + codFeeCost;
              const orderStatus = details.paymentDetails?.status || 'Processing';
              const paymentStatus = details.paymentDetails?.payment_status || (details.paymentMethod === 'Cash on Delivery' ? 'pending' : 'pending');

              // Detect all applied offers for this order
              const appliedOffers: string[] = [];
              if (details.couponCode && couponDiscount > 0) {
                appliedOffers.push(`Coupon ${details.couponCode} (-₹${couponDiscount})`);
              }
              const packOffers = Array.from(new Set(
                calculatedCheckoutCart
                  .filter((it) => it.offer_applied)
                  .map((it) => it.offer_applied as string)
              ));
              appliedOffers.push(...packOffers);

              if (subtotal > 0 && shippingCost === 0) {
                appliedOffers.push(`Free Shipping (Orders above ₹${threshold})`);
              }

              if (details.paymentMethod !== 'Cash on Delivery' && codFee > 0) {
                appliedOffers.push(`Prepaid UPI (Saved ₹${codFee} COD Fee)`);
              }

              const mappedItems = calculatedCheckoutCart.map((it) => ({
                product_id: it.id || (it as any)._id,
                sku: it.SKU || (it as any).sku || '',
                SKU: it.SKU || (it as any).sku || '',
                title: it.title,
                price: it.final_price,
                original_price: it.original_unit_price,
                is_free: it.is_free,
                offer_applied: it.offer_applied || undefined,
                thumbnail: it.thumbnail,
                custom_photo: it.custom_photo,
                custom_text: it.custom_text,
                selected_size: it.selected_size
              }));

              const orderPayload = {
                order_id: orderId,
                name: details.name,
                email: details.email,
                phone: details.phone,
                address: details.address,
                payment_method: details.paymentMethod,
                items: mappedItems,
                grand_total: grandTotal,
                subtotal: subtotal,
                delivery_charge: shippingCost,
                cod_fee: codFeeCost,
                applied_offers: appliedOffers,
                status: orderStatus,
                payment_status: paymentStatus,
                razorpay_order_id: details.paymentDetails?.razorpay_order_id || undefined,
                razorpay_payment_id: details.paymentDetails?.razorpay_payment_id || undefined
              };

              // Save order to MongoDB database (works for both logged-in and guest checkout)
              const isCodOrder = details.paymentMethod === 'Cash on Delivery';
              try {
                await createOrder(token, orderPayload);
              } catch (e) {
                console.error("Order database persistence failed:", e);
                if (isCodOrder) {
                  throw e;
                }
              }

              // Trigger Success Confirmation Popup Modal for COD or verified paid Razorpay Standard Checkout
              const isPaidOnline = details.paymentMethod !== 'Cash on Delivery' && paymentStatus === 'paid';
              if (details.paymentMethod === 'Cash on Delivery' || isPaidOnline) {
                setCompletedOrder(orderPayload);

                if (!buyNowItems) {
                  await syncCartChanges([]);
                }
                setBuyNowItems(null);
                setActiveTab('home');
                showToast(isPaidOnline ? "🎉 Payment verified & order placed!" : "🎉 Order placed successfully!");
              }
            }}
          />
        )}

        {/* Order Confirmation receipt view */}
        {activeTab === 'confirmation' && placedOrder && (
          <OrderConfirmation
            orderId={placedOrder.orderId}
            name={placedOrder.name}
            phone={placedOrder.phone}
            address={placedOrder.address}
            paymentMethod={placedOrder.paymentMethod}
            cart={placedOrder.cart}
            grandTotal={placedOrder.grandTotal}
            onContinue={() => {
              setPlacedOrder(null);
              setSelectedCategory(null);
              setSelectedProduct(null);
              setSearchQuery('');
              setActiveTab('home');
            }}
          />
        )}
        </Suspense>
      </main>

      {/* 5. Floating Capsule Navigation Bar (Mobile Only - Hidden on Desktop, Checkout & Order Confirmation) */}
      {activeTab !== 'checkout' && activeTab !== 'confirmation' && (
        <div className="fixed bottom-6 left-0 right-0 z-40 px-4 flex justify-center pointer-events-none select-none md:hidden">
          <nav className="pointer-events-auto w-full max-w-sm bg-gray-950/95 backdrop-blur-xl border border-gray-800/80 px-6 py-2.5 rounded-full flex items-center justify-between shadow-[0_12px_40px_rgba(0,0,0,0.35)] transition-all">
            
            <button 
              onClick={() => { 
                setActiveTab('home'); 
                setSelectedCategory(null);
                setSelectedProduct(null); 
                setSearchQuery('');
              }}
              className={`relative flex flex-col items-center justify-center p-2 rounded-full transition-all ${
                isTabActive('home') ? 'text-white scale-110' : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              <Home size={19} strokeWidth={isTabActive('home') ? 2.5 : 2} />
              {isTabActive('home') && (
                <span className="absolute -bottom-1.5 w-1 h-1 rounded-full bg-white animate-in zoom-in duration-200" />
              )}
            </button>

            <button 
              onClick={() => setIsSearchModalOpen(true)}
              className="relative flex flex-col items-center justify-center p-2 rounded-full transition-all text-gray-400 hover:text-gray-200"
            >
              <Search size={19} strokeWidth={2} />
            </button>

            <button 
              onClick={() => { 
                setActiveTab('wishlist'); 
                setSelectedProduct(null); 
              }}
              className={`relative flex flex-col items-center justify-center p-2 rounded-full transition-all ${
                isTabActive('wishlist') ? 'text-white scale-110' : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              <Heart size={19} strokeWidth={isTabActive('wishlist') ? 2.5 : 2} />
              {wishlist.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-red-500 rounded-full animate-pulse ring-2 ring-gray-950" />
              )}
              {isTabActive('wishlist') && (
                <span className="absolute -bottom-1.5 w-1 h-1 rounded-full bg-white animate-in zoom-in duration-200" />
              )}
            </button>

            <button 
              onClick={() => setIsCartDrawerOpen(true)}
              className="relative flex flex-col items-center justify-center p-2 rounded-full transition-all text-gray-400 hover:text-gray-200"
            >
              <ShoppingBag size={19} strokeWidth={2} />
              {cart.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-4 h-4 flex items-center justify-center bg-white text-gray-950 rounded-full text-[8px] font-black shadow-sm ring-2 ring-gray-950">
                  {cart.length}
                </span>
              )}
            </button>

            <button 
              onClick={handleProfileClick}
              className={`relative flex flex-col items-center justify-center p-2 rounded-full transition-all ${
                isTabActive('profile') ? 'text-white scale-110' : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              <User size={19} strokeWidth={isTabActive('profile') ? 2.5 : 2} />
              {isTabActive('profile') && (
                <span className="absolute -bottom-1.5 w-1 h-1 rounded-full bg-white animate-in zoom-in duration-200" />
              )}
            </button>

          </nav>
        </div>
      )}

      {/* Auth Modal drawer */}
      <AuthModal 
        isOpen={authModalOpen}
        onClose={() => {
          setAuthModalOpen(false);
          setIntendedAction(null);
        }}
        onSuccess={handleAuthSuccess}
      />

      {/* Toast Notification Container */}
      <div className="fixed bottom-20 right-4 left-4 z-50 flex flex-col gap-2.5 max-w-sm pointer-events-none">
        {toasts.map((toast) => (
          <div 
            key={toast.id}
            className="pointer-events-auto flex items-center justify-between gap-4 px-4 py-3 rounded-xl shadow-xl border border-green-100 bg-white text-gray-900 text-[11px] font-semibold animate-in slide-in-from-bottom-5 duration-300"
          >
            <div className="flex items-center gap-2">
              <Check size={14} className="text-green-500" />
              <span>{toast.message}</span>
            </div>
            <button 
              onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
              className="p-1 text-gray-400 hover:text-gray-655 pointer-events-auto"
            >
              <X size={12} />
            </button>
          </div>
        ))}
      </div>

      {/* Order Confirmation Success Modal Popup */}
      {completedOrder && (
        <Suspense fallback={null}>
          <OrderSuccessModal 
            order={completedOrder} 
            onClose={() => setCompletedOrder(null)} 
          />
        </Suspense>
      )}

      {/* Quick Add Variant Popup Modal (FrameKro style) */}
      {quickAddProduct && (
        <QuickAddModal
          product={quickAddProduct}
          onClose={() => setQuickAddProduct(null)}
          onAddToCart={handleQuickAddBatch}
          onViewDetails={openProductDetails}
        />
      )}

      {/* Slide-over Mini Cart Drawer with Live Offer Unlocks & Free Delivery Meter */}
      <CartDrawer
        isOpen={isCartDrawerOpen}
        onClose={() => setIsCartDrawerOpen(false)}
        cart={cart}
        onRemoveItem={handleRemoveFromCart}
        onIncreaseGroup={handleIncreaseGroupQuantity}
        onDecreaseGroup={handleDecreaseGroupQuantity}
        onRemoveGroup={handleRemoveGroup}
        onProceedToCheckout={() => {
          setIsCartDrawerOpen(false);
          setSelectedProduct(null);
          handleCheckout();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onViewProduct={(cartItem) => {
          const targetId = cartItem.id || cartItem._id;
          const canonical = productsList.find(
            (p) => (p.id || p._id) === targetId || (cartItem.slug && p.slug === cartItem.slug)
          );
          openProductDetails(canonical || cartItem);
        }}
        storeSettings={storeSettings || undefined}
      />

      {/* Live Predictive Search Overlay Modal */}
      <SearchModal
        isOpen={isSearchModalOpen}
        onClose={() => setIsSearchModalOpen(false)}
        products={productsList}
        onSelectProduct={(p) => {
          openProductDetails(p);
        }}
      />
    </div>
  );
}

export default App;
