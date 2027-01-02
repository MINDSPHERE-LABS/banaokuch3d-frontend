import React, { useState } from 'react';
import { User, Mail, Phone, MapPin, Building, Globe, Compass, ShoppingBag, CreditCard, ArrowLeft, X, ShieldCheck } from 'lucide-react';
import type { Product, StoreSettings } from '../types';
import type { SavedAddress } from '../api/auth';
import {
  createRazorpayOrder,
  createRazorpayPaymentLink,
  loadRazorpayScript,
  verifyRazorpayPayment
} from '../api/payment';
import { getEffectivePrice } from '../utils/price';
import { calculateCartItems, groupCalculatedCartItems } from '../utils/cartOffers';
import {
  CHECKOUT_COUPON_OFFERS,
  getCheckoutOfferPercent,
  getGroupCouponOffer,
  getSavedCouponCode,
  saveCouponCode,
  validateCheckoutCoupon
} from '../utils/coupons';
import { BrandBuffer } from './BrandBuffer';
import { trackInitiateCheckout } from '../utils/metaPixel';
import { getImageUrl, isVideoUrl } from '../utils/image';

declare global {
  interface Window {
    Razorpay: any;
  }
}

interface CheckoutFormProps {
  cart: Product[];
  token: string | null;
  initialName?: string;
  initialEmail?: string;
  initialPhone: string;
  initialSavedAddress?: SavedAddress | null;
  onBack: () => void;
  onRemoveItem: (index: number) => void;
  onSyncCart?: (newCart: Product[]) => void;
  onSubmit: (details: {
    name: string;
    email: string;
    phone: string;
    address: string;
    paymentMethod: string;
    paymentDetails?: any;
    couponCode?: string;
    couponDiscount?: number;
    savedAddress?: SavedAddress;
  }) => Promise<void> | void;
  storeSettings?: StoreSettings;
}

function extractTenDigitPhone(raw?: string | null): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length > 10 && (digits.startsWith('91') || digits.startsWith('0'))) {
    return digits.slice(-10);
  }
  return digits.slice(0, 10);
}

export const CheckoutForm: React.FC<CheckoutFormProps> = ({
  cart,
  token,
  initialName,
  initialEmail,
  initialPhone,
  initialSavedAddress,
  onBack,
  onRemoveItem,
  onSyncCart,
  onSubmit,
  storeSettings
}) => {
  const cleanInitialName = (initialName && initialName !== 'Guest' && initialName.toLowerCase() !== 'guest') ? initialName : '';
  const [name, setName] = useState(cleanInitialName);
  const [email, setEmail] = useState(initialEmail || '');
  const [phone, setPhone] = useState(() => extractTenDigitPhone(initialPhone));
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [stateVal, setStateVal] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [isFetchingPincode, setIsFetchingPincode] = useState(false);
  const [pincodeStatus, setPincodeStatus] = useState<string | null>(null);
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'razorpay_upi' | 'cod'>('razorpay_upi');
  const [formError, setFormError] = useState<string | null>(null);
  const COUPON_DISMISSED_KEY = 'bk3d_coupon_dismissed';
  const [couponInput, setCouponInput] = useState<string>(() => getSavedCouponCode());
  const [appliedCoupon, setAppliedCoupon] = useState<string>(() => {
    const saved = getSavedCouponCode();
    if (saved) return saved;
    try {
      if (sessionStorage.getItem(COUPON_DISMISSED_KEY) === '1') return '';
    } catch {}
    return 'PREPAID15';
  });
  const [couponFeedback, setCouponFeedback] = useState<string | null>(null);

  const hasTrackedCheckoutRef = React.useRef(false);

  // Preload Razorpay Standard Checkout script so opening payment is instant
  React.useEffect(() => {
    loadRazorpayScript();
  }, []);

  // Meta Pixel: InitiateCheckout once when checkout form opens
  React.useEffect(() => {
    if (!hasTrackedCheckoutRef.current && cart.length > 0) {
      hasTrackedCheckoutRef.current = true;
      const checkoutValue = calculateCartItems(cart).reduce((sum, it) => sum + it.final_price, 0);
      trackInitiateCheckout(cart, checkoutValue);
    }
  }, [cart]);

  const threshold = storeSettings?.delivery_charge_threshold ?? 999;
  const charge = storeSettings?.delivery_charge ?? 70;
  const codFee = storeSettings?.cod_fee ?? 40;
  const codEnabled = storeSettings?.cod_enabled ?? true;
  const upiEnabled = storeSettings?.upi_enabled ?? true;
  const prepaidDiscountAllowed = (storeSettings?.prepaid_discount_percent ?? 15) > 0;

  const isCodDisabledForCart = cart.some(item => Boolean(item.disable_cod));
  const isCodAvailable = codEnabled && !isCodDisabledForCart;
  const noPaymentMethodsAvailable = !upiEnabled && !isCodAvailable;

  React.useEffect(() => {
    if (!upiEnabled && isCodAvailable && paymentMethod === 'razorpay_upi') {
      setPaymentMethod('cod');
    } else if (!isCodAvailable && upiEnabled && paymentMethod === 'cod') {
      setPaymentMethod('razorpay_upi');
    }
  }, [upiEnabled, isCodAvailable, paymentMethod]);

  const calculatedCart = calculateCartItems(cart);
  const groupedCart = groupCalculatedCartItems(calculatedCart);
  const subtotal = calculatedCart.reduce((sum, item) => sum + item.final_price, 0);
  const displayOfferPercent = getCheckoutOfferPercent(calculatedCart);
  const couponValidation = appliedCoupon && prepaidDiscountAllowed
    ? validateCheckoutCoupon(appliedCoupon, subtotal, calculatedCart)
    : { valid: false, discountAmount: 0, effectivePercent: displayOfferPercent, message: '' };
  const couponDiscount = (paymentMethod === 'razorpay_upi' && couponValidation.valid) ? couponValidation.discountAmount : 0;
  const discountedSubtotal = Math.max(0, subtotal - couponDiscount);
  const shippingCost = calculatedCart.length === 0 ? 0 : (discountedSubtotal >= threshold ? 0 : charge);
  const codFeeCost = (calculatedCart.length > 0 && paymentMethod === 'cod' && isCodAvailable) ? codFee : 0;
  const grandTotal = discountedSubtotal + shippingCost + codFeeCost;

  // Keep auto-applied PREPAID15 persisted only when UPI is enabled and discount is active
  React.useEffect(() => {
    if (!upiEnabled || !prepaidDiscountAllowed) {
      if (appliedCoupon === 'PREPAID15') setAppliedCoupon('');
    } else if (!appliedCoupon && !getSavedCouponCode()) {
      try {
        if (sessionStorage.getItem(COUPON_DISMISSED_KEY) !== '1') {
          setAppliedCoupon('PREPAID15');
          setCouponInput('PREPAID15');
        }
      } catch {}
    }
  }, [upiEnabled, prepaidDiscountAllowed]);

  const handleApplyCouponCode = (overrideCode?: string) => {
    const codeToTry = (overrideCode ?? couponInput).trim().toUpperCase();
    const res = validateCheckoutCoupon(codeToTry, subtotal, calculatedCart);
    if (!res.valid) {
      setCouponFeedback(res.message);
      return;
    }
    try {
      sessionStorage.removeItem(COUPON_DISMISSED_KEY);
    } catch {}
    setCouponInput(codeToTry);
    setAppliedCoupon(codeToTry);
    saveCouponCode(codeToTry);
    if (upiEnabled && paymentMethod !== 'razorpay_upi') {
      setPaymentMethod('razorpay_upi');
    }
    setCouponFeedback(`✓ ${res.message}`);
  };

  const handleRemoveCouponCode = () => {
    try {
      sessionStorage.setItem(COUPON_DISMISSED_KEY, '1');
    } catch {}
    setAppliedCoupon('');
    setCouponInput('');
    setCouponFeedback(null);
    saveCouponCode(null);
  };

  // Automatic Pincode Lookup (Fetches City & State from India Post API)
  React.useEffect(() => {
    const cleanPincode = pinCode.trim();
    if (cleanPincode.length === 6 && /^[1-9][0-9]{5}$/.test(cleanPincode)) {
      setIsFetchingPincode(true);
      setPincodeStatus("Detecting city & state...");
      
      fetch(`https://api.postalpincode.in/pincode/${cleanPincode}`)
        .then((res) => res.json())
        .then((data) => {
          if (Array.isArray(data) && data[0]?.Status === "Success" && data[0]?.PostOffice?.length > 0) {
            const po = data[0].PostOffice[0];
            const detectedCity = po.District || po.Name || "";
            const detectedState = po.State || "";

            if (detectedCity) setCity(detectedCity);
            if (detectedState) setStateVal(detectedState);
            setPincodeStatus(`✨ Auto-detected: ${detectedCity}, ${detectedState}`);
          } else {
            setPincodeStatus("⚠️ Location not found for this pincode");
          }
        })
        .catch((err) => {
          console.error("Pincode fetch error:", err);
          setPincodeStatus(null);
        })
        .finally(() => {
          setIsFetchingPincode(false);
        });
    } else {
      setPincodeStatus(null);
    }
  }, [pinCode]);

  // GPS Current Location Detection
  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      setPincodeStatus("⚠️ Geolocation not supported by your browser");
      return;
    }
    setIsFetchingPincode(true);
    setPincodeStatus("Detecting GPS location...");
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const { latitude, longitude } = position.coords;
          const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1`);
          const data = await res.json();
          if (data && data.address) {
            const detectedPincode = (data.address.postcode || "").replace(/[^0-9]/g, '');
            const detectedCity = data.address.city || data.address.town || data.address.village || data.address.county || data.address.district || "";
            const detectedState = data.address.state || "";
            if (detectedPincode && detectedPincode.length === 6) {
              setPinCode(detectedPincode);
            }
            if (detectedCity) setCity(detectedCity);
            if (detectedState) setStateVal(detectedState);
            setPincodeStatus(`✨ Detected: ${detectedCity || detectedState || 'Location found'}`);
          } else {
            setPincodeStatus("⚠️ Could not detect postal address. Please enter Pincode.");
          }
        } catch (err) {
          setPincodeStatus("⚠️ GPS lookup error. Please enter 6-digit Pincode.");
        } finally {
          setIsFetchingPincode(false);
        }
      },
      () => {
        setIsFetchingPincode(false);
        setPincodeStatus("⚠️ Location access denied. Please enter 6-digit Pincode.");
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  // Auto-fill saved shipping address from account profile or local storage
  React.useEffect(() => {
    let saved: SavedAddress & { street?: string; apartment?: string } = {};
    const savedAddressStr = localStorage.getItem('bk3d_saved_address');
    if (savedAddressStr) {
      try {
        saved = JSON.parse(savedAddressStr) || {};
      } catch (e) {}
    }

    const source: SavedAddress & { street?: string; apartment?: string } = {
      ...saved,
      ...(initialSavedAddress || {})
    };

    if (source.name && !name) setName(source.name);
    if (source.email && !email) setEmail(source.email);
    if (source.phone && !phone) setPhone(extractTenDigitPhone(source.phone));
    if (source.address && !address) setAddress(source.address);
    else if (source.street && !address) setAddress(source.street + (source.apartment ? `, ${source.apartment}` : ''));
    if (source.city && !city) setCity(source.city);
    if (source.stateVal && !stateVal) setStateVal(source.stateVal);
    if (source.pinCode && !pinCode) setPinCode(source.pinCode);
  }, [initialSavedAddress]);

  // Persist typed address draft locally so next checkout stays pre-filled
  React.useEffect(() => {
    if (!address.trim() && !pinCode.trim() && !city.trim() && !stateVal.trim()) return;
    try {
      localStorage.setItem('bk3d_saved_address', JSON.stringify({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        address: address.trim(),
        city: city.trim(),
        stateVal: stateVal.trim(),
        pinCode: pinCode.trim()
      }));
    } catch (e) {}
  }, [name, email, phone, address, city, stateVal, pinCode]);

  const showValidationError = (msg: string, fieldName?: string) => {
    setFormError(msg);
    if (fieldName) {
      const el = document.querySelector<HTMLElement>(`[name="${fieldName}"]`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setTimeout(() => el.focus({ preventScroll: true }), 200);
      }
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!name.trim()) {
      showValidationError('Please enter your full name.', 'name');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      showValidationError('Please enter a valid email address for your order invoice.', 'email');
      return;
    }
    if (!/^\d{10}$/.test(phone)) {
      showValidationError('Please enter a valid 10-digit WhatsApp mobile number.', 'phone');
      return;
    }
    if (!pinCode.trim() || pinCode.length !== 6) {
      showValidationError('Please enter a valid 6-digit postal Pin Code.', 'postal-code');
      return;
    }
    if (!city.trim() || !stateVal.trim()) {
      showValidationError('Please provide your City and State.', 'city');
      return;
    }
    if (!address.trim() || address.trim().length < 5) {
      showValidationError('Please enter your complete delivery address (Flat/House no., Street, Landmark).', 'address');
      return;
    }

    // Validate missing customization photo/info for custom items in cart
    const missingInfoItem = cart.find(item => Boolean(item.allow_photo_upload && !item.custom_photo));
    if (missingInfoItem) {
      showValidationError(`Please upload your customization photo for "${missingInfoItem.title}" before placing the order.`);
      return;
    }
    const missingTextItem = cart.find(item => {
      const needsText = item.allow_custom_text === true || (item.allow_custom_text !== false && (/custom\s+names?/i.test(item.title || '') || /custom-names?/i.test(item.slug || '')));
      return needsText && !(item.custom_text && item.custom_text.trim());
    });
    if (missingTextItem) {
      showValidationError(`Please enter the name(s) to print for "${missingTextItem.title}" before placing the order.`);
      return;
    }

    // Save address locally for auto-fill on next checkout
    try {
      localStorage.setItem('bk3d_saved_address', JSON.stringify({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        address: address.trim(),
        city: city.trim(),
        stateVal: stateVal.trim(),
        pinCode: pinCode.trim()
      }));
    } catch (e) {}

    const fullAddress = `${address.trim()}, ${city.trim()}, ${stateVal.trim()} - ${pinCode.trim()}`;
    const fullPhone = `91${phone}`;
    const savedAddressPayload: SavedAddress = {
      name: name.trim(),
      email: email.trim(),
      phone: fullPhone,
      address: address.trim(),
      city: city.trim(),
      stateVal: stateVal.trim(),
      pinCode: pinCode.trim()
    };

    if (noPaymentMethodsAvailable) {
      showValidationError('No payment methods are currently enabled. Please contact support.');
      return;
    }

    if (paymentMethod === 'cod') {
      setIsProcessingPayment(true);
      try {
        await onSubmit({
          name: name.trim(),
          email: email.trim(),
          phone: fullPhone,
          address: fullAddress,
          paymentMethod: 'Cash on Delivery',
          couponCode: undefined,
          couponDiscount: 0,
          savedAddress: savedAddressPayload
        });
      } catch (err: any) {
        console.error('COD order creation failed:', err);
        setFormError(err.message || 'Failed to place Cash on Delivery order. Please try again.');
        setIsProcessingPayment(false);
      }
      return;
    }

    // Razorpay Standard Checkout Modal (skips mobile re-entry screen, opens directly on UPI/Card options)
    setIsProcessingPayment(true);
    try {
      const origin = window.location.origin + window.location.pathname;
      const receipt = `rcpt_${Date.now()}`;

      const [scriptLoaded, orderRes] = await Promise.all([
        loadRazorpayScript(),
        createRazorpayOrder(token, grandTotal, receipt).catch(() => null)
      ]);

      const canOpenStandardCheckout = Boolean(
        scriptLoaded &&
        typeof window !== 'undefined' &&
        window.Razorpay &&
        orderRes?.success &&
        orderRes?.razorpay_order_id &&
        !orderRes.mock
      );

      if (canOpenStandardCheckout && orderRes) {
        // 1. Pre-save pending order in MongoDB with razorpay_order_id for webhook & verification lookup
        try {
          await onSubmit({
            name: name.trim(),
            email: email.trim(),
            phone: fullPhone,
            address: fullAddress,
            paymentMethod: 'Razorpay UPI',
            couponCode: couponDiscount > 0 ? appliedCoupon : undefined,
            couponDiscount: couponDiscount,
            savedAddress: savedAddressPayload,
            paymentDetails: {
              order_id: receipt,
              razorpay_order_id: orderRes.razorpay_order_id,
              status: 'Pending Payment',
              payment_status: 'pending'
            }
          });
        } catch (err: any) {
          console.error('Failed to save pending order to database:', err);
        }

        const rzp = new window.Razorpay({
          key: orderRes.key_id,
          amount: orderRes.amount,
          currency: orderRes.currency || 'INR',
          name: 'Banaokuch3D',
          description: 'Banaokuch3D',
          order_id: orderRes.razorpay_order_id,
          prefill: {
            name: name.trim(),
            email: email.trim(),
            contact: `+${fullPhone}`
          },
          readonly: {
            contact: true,
            email: true,
            name: true
          },
          notes: {
            order_id: receipt,
            receipt: receipt
          },
          theme: {
            color: '#041E42'
          },
          handler: async (rzpResponse: any) => {
            try {
              const rzpOrderId = rzpResponse.razorpay_order_id || orderRes.razorpay_order_id;
              await verifyRazorpayPayment(token, {
                razorpay_order_id: rzpOrderId,
                razorpay_payment_id: rzpResponse.razorpay_payment_id,
                razorpay_signature: rzpResponse.razorpay_signature
              });
              try {
                localStorage.removeItem('bk3d_pending_order');
              } catch {}
              await onSubmit({
                name: name.trim(),
                email: email.trim(),
                phone: fullPhone,
                address: fullAddress,
                paymentMethod: 'Razorpay UPI',
                couponCode: couponDiscount > 0 ? appliedCoupon : undefined,
                couponDiscount: couponDiscount,
                savedAddress: savedAddressPayload,
                paymentDetails: {
                  order_id: receipt,
                  razorpay_order_id: rzpOrderId,
                  razorpay_payment_id: rzpResponse.razorpay_payment_id,
                  status: 'Processing',
                  payment_status: 'paid'
                }
              });
            } catch (verifyErr: any) {
              console.error('Razorpay payment verification failed:', verifyErr);
              alert(verifyErr?.message || 'Payment verification failed. Please contact support with your payment ID.');
            } finally {
              setIsProcessingPayment(false);
            }
          },
          modal: {
            ondismiss: () => {
              setIsProcessingPayment(false);
            }
          }
        });

        rzp.on('payment.failed', (failResp: any) => {
          console.error('Razorpay checkout payment.failed:', failResp?.error);
          setIsProcessingPayment(false);
          alert(failResp?.error?.description || 'Payment failed or was cancelled. Please try again.');
        });

        rzp.open();
        return;
      }

      // Fallback to hosted Payment Link if checkout.js script is blocked or in local mock mode
      // 1. Create order in MongoDB with status "Pending Payment" before redirecting
      try {
        await onSubmit({
          name: name.trim(),
          email: email.trim(),
          phone: fullPhone,
          address: fullAddress,
          paymentMethod: 'Razorpay UPI',
          couponCode: couponDiscount > 0 ? appliedCoupon : undefined,
          couponDiscount: couponDiscount,
          savedAddress: savedAddressPayload,
          paymentDetails: {
            order_id: receipt,
            status: 'Pending Payment',
            payment_status: 'pending'
          }
        });
      } catch (err: any) {
        console.error('Failed to save pending order to database:', err);
      }

      // Save custom photos in sessionStorage safely during payment session
      cart.forEach((item, idx) => {
        if (item.custom_photo) {
          try {
            sessionStorage.setItem(`bk3d_custom_photo_${idx}`, item.custom_photo);
          } catch (e) {}
        }
      });

      // Save clean order context locally without heavy Base64 image data
      const cleanCartForStorage = cart.map((item, idx) => ({
        id: item.id || (item as any)._id,
        sku: item.SKU || (item as any).sku || '',
        SKU: item.SKU || (item as any).sku || '',
        title: item.title,
        price: getEffectivePrice(item),
        selected_size: item.selected_size,
        disable_cod: item.disable_cod,
        custom_photo: item.custom_photo || undefined,
        custom_text: item.custom_text || undefined,
        storage_photo_key: item.custom_photo ? `bk3d_custom_photo_${idx}` : undefined,
        thumbnail: typeof item.thumbnail === 'string' && item.thumbnail.startsWith('data:') ? item.thumbnail.slice(0, 60) + '...' : item.thumbnail
      }));

      const pendingOrder = {
        orderId: receipt,
        name: name.trim(),
        email: email.trim(),
        phone: fullPhone,
        address: fullAddress,
        cart: cleanCartForStorage,
        grandTotal
      };
      
      try {
        localStorage.setItem('bk3d_pending_order', JSON.stringify(pendingOrder));
      } catch (e) {
        console.warn('LocalStorage pending order save fallback:', e);
      }

      const linkRes = await createRazorpayPaymentLink(token, {
        amount: grandTotal,
        receipt: receipt,
        name: name.trim(),
        email: email.trim(),
        phone: fullPhone,
        callback_url: origin,
        address: fullAddress,
        items: cart.map((it) => ({
          product_id: it.id || (it as any)._id,
          sku: it.SKU || (it as any).sku || '',
          SKU: it.SKU || (it as any).sku || '',
          title: it.title,
          price: getEffectivePrice(it),
          thumbnail: typeof it.thumbnail === 'string' && it.thumbnail.startsWith('data:') ? it.thumbnail.slice(0, 60) : it.thumbnail
        }))
      });

      if (!linkRes || !linkRes.success || !linkRes.short_url) {
        alert(linkRes?.error || 'Failed to generate Razorpay payment gateway link.');
        setIsProcessingPayment(false);
        return;
      }

      // Direct hosted gateway redirect
      window.location.href = linkRes.short_url;
    } catch (err: any) {
      console.error('Razorpay checkout error:', err);
      alert(err.message || 'Error opening Razorpay payment gateway.');
      setIsProcessingPayment(false);
    }
  };

  return (
    <form onSubmit={handleFormSubmit} noValidate className="w-full flex flex-col lg:flex-row gap-6 pb-24 lg:pb-0 text-left animate-in fade-in duration-300">
      {/* Left side: Checkout Form details */}
      <div className="flex-1 flex flex-col gap-5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 self-start text-[10px] font-bold uppercase tracking-wider text-gray-500 hover:text-gray-900 transition-colors cursor-pointer"
        >
          <ArrowLeft size={12} />
          <span>Back</span>
        </button>

        <div className="flex items-center justify-between gap-3 flex-wrap">
          <h2 className="text-xl font-display font-black text-black">Delivery Details</h2>
          {couponDiscount > 0 && (
            <span className="text-[10px] font-black text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
              🎉 {appliedCoupon} Applied · Save ₹{couponDiscount.toLocaleString('en-IN')}
            </span>
          )}
        </div>

        {formError && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-700">
            {formError}
          </div>
        )}

        {/* Contact info section */}
        <div className="bg-white border border-gray-150 p-4 rounded-2xl flex flex-col gap-3">
          <h3 className="text-[10px] font-black uppercase tracking-widest text-black border-b border-gray-100 pb-1.5 flex items-center gap-1.5">
            <User size={13} className="text-black" />
            <span>Contact Details</span>
          </h3>
          
          <div className="flex flex-col gap-1">
            <label className="text-[9px] uppercase font-bold text-black">Full Name *</label>
            <div className="relative">
              <User size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                name="name"
                autoComplete="name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your full name"
                className="w-full bg-white border border-gray-300 text-base sm:text-xs font-semibold pl-8 pr-3 py-2.5 rounded-xl focus:outline-none focus:ring-1 focus:ring-black text-black placeholder-gray-400"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-[9px] uppercase font-bold text-black">Email Address *</label>
            <div className="relative">
              <Mail size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="email"
                name="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full bg-white border border-gray-300 text-base sm:text-xs font-semibold pl-8 pr-3 py-2.5 rounded-xl focus:outline-none focus:ring-1 focus:ring-black text-black placeholder-gray-400"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-[9px] uppercase font-bold text-black">WhatsApp Mobile Number *</label>
            <div className="relative flex items-center">
              <Phone size={13} className="absolute left-3 text-gray-400 pointer-events-none" />
              <span className="absolute left-8 text-sm sm:text-xs font-bold text-gray-700 select-none pointer-events-none">+91</span>
              <input
                type="tel"
                inputMode="numeric"
                name="phone"
                autoComplete="tel-national"
                required
                maxLength={10}
                pattern="[0-9]{10}"
                value={phone}
                onChange={(e) => setPhone(extractTenDigitPhone(e.target.value))}
                placeholder="9876543210"
                className="w-full bg-white border border-gray-300 text-base sm:text-xs font-semibold pl-16 pr-3 py-2.5 rounded-xl focus:outline-none focus:ring-1 focus:ring-black text-black placeholder-gray-400"
              />
            </div>
            <span className="text-[8.5px] text-gray-500">Order confirmation &amp; tracking updates will be sent to this 10-digit WhatsApp number.</span>
          </div>
        </div>

        {/* Address details section */}
        <div className="bg-white border border-gray-150 p-4 rounded-2xl flex flex-col gap-3.5">
          <div className="flex items-center justify-between border-b border-gray-100 pb-2">
            <h3 className="text-[10px] font-black uppercase tracking-widest text-black flex items-center gap-1.5">
              <MapPin size={13} className="text-black" />
              <span>Shipping Location</span>
            </h3>
            <button
              type="button"
              onClick={handleDetectLocation}
              disabled={isFetchingPincode}
              className="text-[9.5px] font-bold text-blue-700 hover:text-blue-900 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-2.5 py-1 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
              title="Auto-detect location from GPS"
            >
              <Compass size={11} className={isFetchingPincode ? "animate-spin" : ""} />
              <span>{isFetchingPincode ? "Detecting..." : "Auto-Detect GPS"}</span>
            </button>
          </div>

          {/* 1. Pin Code with Auto-detection */}
          <div className="flex flex-col gap-1">
            <div className="flex justify-between items-center">
              <label className="text-[9px] uppercase font-bold text-black">Postal Pin Code *</label>
              {isFetchingPincode && (
                <span className="text-[8.5px] font-bold text-blue-600 animate-pulse">Detecting location...</span>
              )}
            </div>
            <div className="relative">
              <Compass size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                inputMode="numeric"
                name="postal-code"
                autoComplete="postal-code"
                required
                maxLength={6}
                pattern="[0-9]{6}"
                value={pinCode}
                onChange={(e) => setPinCode(e.target.value.replace(/[^0-9]/g, ''))}
                placeholder="Enter 6-digit Pincode (e.g. 400001)"
                className="w-full bg-white border border-gray-300 text-base sm:text-xs font-semibold pl-8 pr-3 py-2.5 rounded-xl focus:outline-none focus:ring-1 focus:ring-black text-black placeholder-gray-400"
              />
            </div>
            {pincodeStatus && (
              <span className={`text-[9.5px] font-bold mt-0.5 block ${pincodeStatus.includes('✨') ? 'text-emerald-700' : 'text-amber-600'}`}>
                {pincodeStatus}
              </span>
            )}
          </div>

          {/* 2. Auto-detected City & State */}
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between">
                <label className="text-[9px] uppercase font-bold text-black">City *</label>
                {city && <span className="text-[8px] font-bold text-emerald-700">Auto-filled</span>}
              </div>
              <div className="relative">
                <Globe size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  name="city"
                  autoComplete="address-level2"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="City / District"
                  className="w-full bg-gray-50/60 border border-gray-300 text-base sm:text-xs font-semibold pl-8 pr-3 py-2.5 rounded-xl focus:outline-none focus:ring-1 focus:ring-black text-black placeholder-gray-400"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between">
                <label className="text-[9px] uppercase font-bold text-black">State *</label>
                {stateVal && <span className="text-[8px] font-bold text-emerald-700">Auto-filled</span>}
              </div>
              <div className="relative">
                <Building size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  name="state"
                  autoComplete="address-level1"
                  required
                  value={stateVal}
                  onChange={(e) => setStateVal(e.target.value)}
                  placeholder="State"
                  className="w-full bg-gray-50/60 border border-gray-300 text-base sm:text-xs font-semibold pl-8 pr-3 py-2.5 rounded-xl focus:outline-none focus:ring-1 focus:ring-black text-black placeholder-gray-400"
                />
              </div>
            </div>
          </div>

          {/* 3. Single Address Input */}
          <div className="flex flex-col gap-1">
            <label className="text-[9px] uppercase font-bold text-black">Delivery Address *</label>
            <div className="relative">
              <MapPin size={13} className="absolute left-3 top-3 text-gray-400" />
              <textarea
                name="address"
                autoComplete="street-address"
                required
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Plot / Flat number, Building Name, Street / Road, Area Landmark"
                className="w-full bg-white border border-gray-300 text-base sm:text-xs font-semibold pl-8 pr-3 py-2.5 rounded-xl focus:outline-none focus:ring-1 focus:ring-black text-black placeholder-gray-400 resize-none leading-relaxed"
              />
            </div>
            <span className="text-[8.5px] text-gray-500">
              Start with plot/flat/house number, building name, followed by area landmark for hassle-free delivery.
            </span>
          </div>
        </div>

        {/* Payment Options Section */}
        <div className="bg-white border border-gray-150 p-4 rounded-2xl flex flex-col gap-3">
          <div className="flex items-center justify-between border-b border-gray-100 pb-2">
            <h3 className="text-[10px] font-black uppercase tracking-widest text-black flex items-center gap-1.5">
              <CreditCard size={13} className="text-black" />
              <span>Payment Option</span>
            </h3>
            <span className="text-[9px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full flex items-center gap-1 shrink-0">
              <ShieldCheck size={11} />
              <span>100% SECURE CHECKOUT</span>
            </span>
          </div>

          <div className="flex flex-col gap-2.5">
            {/* Razorpay UPI */}
            {upiEnabled && (
            <label 
              onClick={() => setPaymentMethod('razorpay_upi')}
              className={`flex items-start gap-3 p-3.5 border rounded-2xl cursor-pointer transition-all ${
                paymentMethod === 'razorpay_upi'
                  ? 'border-black bg-gray-50 shadow-xs'
                  : 'border-gray-200 hover:border-gray-300 bg-white'
              }`}
            >
              <input
                type="radio"
                name="payment"
                value="razorpay_upi"
                checked={paymentMethod === 'razorpay_upi'}
                onChange={() => setPaymentMethod('razorpay_upi')}
                className="accent-black mt-0.5"
              />
              <div className="flex flex-col text-left flex-grow">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-black">UPI Payment (GPay, PhonePe, Paytm, QR Code)</span>
                </div>
                <span className="text-[9px] font-semibold text-gray-800 mt-0.5">
                  Instant payment via GPay, PhonePe, Paytm, BHIM &amp; UPI QR. Apply PREPAID15 for {displayOfferPercent}% off.
                </span>
              </div>
            </label>
            )}

            {/* Cash on Delivery option */}
            {isCodDisabledForCart ? (
              <div className="flex items-start gap-3 p-3.5 border border-red-200 bg-red-50/70 rounded-2xl opacity-80 cursor-not-allowed select-none">
                <input type="radio" disabled checked={false} className="mt-0.5 cursor-not-allowed" />
                <div className="flex flex-col text-left flex-grow">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-gray-500 line-through">Cash on Delivery (COD)</span>
                    <span className="text-[8.5px] font-black text-red-700 bg-red-100 border border-red-200 px-2 py-0.5 rounded-full">
                      COD UNAVAILABLE
                    </span>
                  </div>
                  <span className="text-[9px] font-bold text-red-700 mt-0.5">
                    Customized items require upfront online payment. Please pay via UPI.
                  </span>
                </div>
              </div>
            ) : isCodAvailable ? (
              <label 
                onClick={() => setPaymentMethod('cod')}
                className={`flex items-start gap-3 p-3.5 border rounded-2xl cursor-pointer transition-all ${
                  paymentMethod === 'cod'
                    ? 'border-black bg-gray-50 shadow-xs'
                    : 'border-gray-200 hover:border-gray-300 bg-white'
                }`}
              >
                <input
                  type="radio"
                  name="payment"
                  value="cod"
                  checked={paymentMethod === 'cod'}
                  onChange={() => setPaymentMethod('cod')}
                  className="accent-black mt-0.5"
                />
                <div className="flex flex-col text-left flex-grow">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-black">Cash on Delivery (COD)</span>
                    <span className="text-[9px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                      + ₹{codFee} COD Fee
                    </span>
                  </div>
                  <span className="text-[9px] font-semibold text-gray-700 mt-0.5">
                    Pay cash upon delivery (+ ₹{codFee} COD handling fee).
                  </span>
                </div>
              </label>
            ) : null}

            {noPaymentMethodsAvailable && (
              <div className="p-3.5 border border-red-200 bg-red-50 rounded-2xl text-xs font-bold text-red-700">
                Online UPI and COD are currently disabled for this checkout. Please contact support.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Right side: Simple Order Summary Card */}
      <div className="w-full lg:w-96 flex flex-col gap-4 self-start">
        <div className="bg-white border border-gray-200 p-5 rounded-2xl flex flex-col gap-4 shadow-xs">
          <div className="flex items-center justify-between border-b border-gray-100 pb-3">
            <h3 className="text-xs font-black uppercase tracking-wider text-gray-950 flex items-center gap-1.5">
              <ShoppingBag size={14} className="text-gray-950" />
              <span>Order Summary</span>
            </h3>
            <span className="text-[11px] font-bold text-gray-500">
              {calculatedCart.length} {calculatedCart.length === 1 ? 'item' : 'items'}
            </span>
          </div>

          {/* Items List with Working Quantity Controls */}
          <div className="flex flex-col divide-y divide-gray-100 max-h-64 overflow-y-auto">
            {groupedCart.length === 0 ? (
              <div className="py-4 text-center flex flex-col items-center gap-2">
                <p className="text-xs font-semibold text-gray-500">Your checkout bag is empty.</p>
                <button
                  type="button"
                  onClick={onBack}
                  className="text-xs font-bold text-black underline cursor-pointer"
                >
                  Return to Shop
                </button>
              </div>
            ) : groupedCart.map((group) => {
              const itemOffer =
                paymentMethod === 'razorpay_upi' && couponValidation.valid
                  ? getGroupCouponOffer(group, appliedCoupon)
                  : null;
              return (
              <div key={group.group_id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                {group.thumbnail && !isVideoUrl(group.thumbnail) && (
                  <img
                    src={getImageUrl(group.thumbnail)}
                    alt={group.title}
                    className="w-12 h-12 rounded-xl object-cover border border-gray-200 shrink-0 bg-gray-50"
                  />
                )}
                <div className="flex-1 min-w-0">
                  <h4 className="text-xs font-bold text-gray-950 truncate" title={group.title}>
                    {group.title}
                  </h4>
                  <div className="flex items-center gap-2 mt-1 flex-wrap">
                    {group.is_free ? (
                      <span className="text-[10px] font-black text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">FREE</span>
                    ) : itemOffer?.hasOfferApplied ? (
                      <>
                        <span className="text-xs font-black text-emerald-700">
                          ₹{itemOffer.offeredTotalPrice.toLocaleString('en-IN')}
                        </span>
                        <span className="text-[10px] text-gray-400 line-through">
                          ₹{group.total_final_price.toLocaleString('en-IN')}
                        </span>
                      </>
                    ) : (
                      <span className="text-xs font-black text-gray-900">
                        ₹{group.total_final_price.toLocaleString('en-IN')}
                      </span>
                    )}
                    {group.selected_size && (
                      <span className="text-[10px] font-medium text-gray-500">{group.selected_size}</span>
                    )}
                    {group.custom_photo && (
                      <span className="text-[10px] font-semibold text-blue-700">• Photo attached</span>
                    )}
                    {group.custom_text && (
                      <span className="text-[10px] font-semibold text-teal-700">• Name(s): {group.custom_text}</span>
                    )}
                  </div>
                </div>

                {/* Quantity Stepper (- QTY +) + Remove */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <div className="inline-flex items-center border border-gray-200 rounded-lg bg-gray-50">
                    <button
                      type="button"
                      onClick={() => {
                        if (group.cart_indices.length > 0) {
                          onRemoveItem(group.cart_indices[group.cart_indices.length - 1]);
                        }
                      }}
                      className="w-7 h-7 flex items-center justify-center text-gray-700 hover:bg-gray-200 hover:text-black rounded-l-lg font-bold text-xs cursor-pointer transition-colors"
                      aria-label="Decrease quantity"
                    >
                      −
                    </button>
                    <span className="w-6 text-center text-xs font-black text-gray-950 select-none">
                      {group.quantity}
                    </span>
                    {onSyncCart && (
                      <button
                        type="button"
                        onClick={() => {
                          const itemToAdd: Product = { ...group.sample_item };
                          delete (itemToAdd as any).cart_index;
                          delete (itemToAdd as any).original_unit_price;
                          delete (itemToAdd as any).final_price;
                          delete (itemToAdd as any).is_free;
                          delete (itemToAdd as any).offer_applied;
                          onSyncCart([...cart, itemToAdd]);
                        }}
                        className="w-7 h-7 flex items-center justify-center text-gray-700 hover:bg-gray-200 hover:text-black rounded-r-lg font-bold text-xs cursor-pointer transition-colors"
                        aria-label="Increase quantity"
                      >
                        +
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (onSyncCart) {
                        const removeSet = new Set(group.cart_indices);
                        onSyncCart(cart.filter((_, i) => !removeSet.has(i)));
                      } else {
                        group.cart_indices.forEach((idx) => onRemoveItem(idx));
                      }
                    }}
                    className="p-1 text-gray-400 hover:text-red-600 transition-colors cursor-pointer"
                    title="Remove item"
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>
              );
            })}
          </div>

          {/* Simple Coupon Control (when UPI online payment is enabled) */}
          {upiEnabled && (
          <div className="border-t border-gray-100 pt-3">
            {appliedCoupon && couponValidation.valid ? (
              <div className="flex items-center justify-between gap-2 bg-emerald-50/70 border border-emerald-200 rounded-xl px-3 py-2">
                <div className="min-w-0">
                  <span className="text-[11px] font-mono font-black text-emerald-800">{appliedCoupon}</span>
                  <span className="text-[11px] font-semibold text-emerald-700 ml-1.5">
                    {paymentMethod === 'razorpay_upi' ? `${couponValidation.effectivePercent}% off applied` : 'Select UPI to apply'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleRemoveCouponCode}
                  className="text-[10px] font-bold text-red-600 hover:text-red-700 cursor-pointer shrink-0"
                >
                  Remove
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="Promo code"
                    className="flex-1 bg-gray-50 border border-gray-200 rounded-lg px-3 py-1.5 text-xs font-mono font-bold uppercase text-gray-900 placeholder:normal-case placeholder:font-sans placeholder:text-gray-400 focus:outline-none focus:ring-1 focus:ring-black"
                  />
                  <button
                    type="button"
                    onClick={() => handleApplyCouponCode()}
                    className="px-3.5 py-1.5 rounded-lg bg-gray-950 hover:bg-gray-800 text-white text-[11px] font-bold cursor-pointer"
                  >
                    Apply
                  </button>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {CHECKOUT_COUPON_OFFERS.map((offer) => (
                    <button
                      key={offer.code}
                      type="button"
                      onClick={() => handleApplyCouponCode(offer.code)}
                      className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md border border-dashed border-gray-300 text-gray-700 hover:border-gray-600 cursor-pointer transition-colors"
                    >
                      {offer.code} ({offer.code === 'PREPAID15' ? displayOfferPercent : offer.discountPercent}% OFF)
                    </button>
                  ))}
                </div>
                {couponFeedback && (
                  <p className="text-[10px] font-semibold text-red-600">{couponFeedback}</p>
                )}
              </div>
            )}
          </div>
          )}

          {/* Simple Totals */}
          <div className="border-t border-gray-100 pt-3 flex flex-col gap-2 text-xs">
            <div className="flex justify-between text-gray-600 font-medium">
              <span>Subtotal</span>
              <span className="font-bold text-gray-900">₹{subtotal.toLocaleString('en-IN')}</span>
            </div>
            {couponDiscount > 0 && (
              <div className="flex justify-between text-emerald-700 font-semibold">
                <span>Discount ({appliedCoupon})</span>
                <span>−₹{couponDiscount.toLocaleString('en-IN')}</span>
              </div>
            )}
            <div className="flex justify-between text-gray-600 font-medium">
              <span>Delivery</span>
              <span className={`font-bold ${shippingCost === 0 ? 'text-emerald-700' : 'text-gray-900'}`}>
                {shippingCost === 0 ? 'FREE' : `₹${shippingCost}`}
              </span>
            </div>
            {paymentMethod === 'cod' && codFeeCost > 0 && (
              <div className="flex justify-between text-amber-700 font-semibold">
                <span>COD Fee</span>
                <span>+₹{codFeeCost}</span>
              </div>
            )}
            <div className="flex justify-between items-center border-t border-gray-100 pt-2.5 mt-0.5 text-sm font-black text-gray-950">
              <span>Total</span>
              <span>₹{grandTotal.toLocaleString('en-IN')}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={isProcessingPayment || noPaymentMethodsAvailable || calculatedCart.length === 0}
            className="w-full py-3.5 bg-[#041E42] text-white rounded-xl text-xs font-black uppercase tracking-wide hover:bg-[#082a56] disabled:bg-gray-400 transition-colors flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
          >
            <CreditCard size={14} />
            <span>
              {isProcessingPayment
                ? 'Opening Secure Payment...'
                : paymentMethod === 'razorpay_upi'
                  ? `Pay ₹${grandTotal.toLocaleString('en-IN')} Securely (UPI / Card)`
                  : `Place COD Order (₹${grandTotal.toLocaleString('en-IN')})`}
            </span>
          </button>

          {/* Compact Trust Strip */}
          <div className="flex flex-col gap-1.5 pt-2 border-t border-gray-100 text-[10px] font-semibold text-gray-600">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1 text-emerald-800">
                <ShieldCheck size={12} className="text-emerald-600 shrink-0" />
                <span>Verified Razorpay · UPI, GPay, PhonePe, Cards</span>
              </span>
            </div>
            <p className="text-[10px] text-gray-500">
              Dispatch in 2–4 days · Foam-lined rigid box · Free replacement if damaged in transit
            </p>
          </div>
        </div>
      </div>

      {/* Mobile Sticky Bottom Pay Bar */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-gray-200 px-4 py-3 shadow-[0_-4px_20px_rgba(0,0,0,0.08)] flex items-center justify-between gap-3">
        <div className="flex flex-col leading-tight min-w-0">
          <span className="text-base font-black text-gray-950">₹{grandTotal.toLocaleString('en-IN')}</span>
          <span className="text-[10px] font-bold text-emerald-700 truncate">
            {couponDiscount > 0
              ? `Saved ₹${couponDiscount.toLocaleString('en-IN')} (${appliedCoupon})`
              : shippingCost === 0
                ? 'Free delivery included'
                : paymentMethod === 'cod'
                  ? `Includes ₹${codFeeCost} COD fee`
                  : `Includes ₹${shippingCost} delivery`}
          </span>
        </div>
        <button
          type="submit"
          disabled={isProcessingPayment || noPaymentMethodsAvailable || calculatedCart.length === 0}
          className="flex-shrink-0 px-5 py-3 rounded-xl bg-[#041E42] text-white text-xs font-black uppercase tracking-wider shadow-md active:scale-95 transition-all disabled:bg-gray-400 cursor-pointer flex items-center gap-1.5"
        >
          <CreditCard size={14} />
          <span>{isProcessingPayment ? 'Opening...' : paymentMethod === 'razorpay_upi' ? 'Pay Now' : 'Place Order'}</span>
        </button>
      </div>
      {isProcessingPayment && <BrandBuffer fullScreen message="Opening Secure Payment..." />}
    </form>
  );
};
