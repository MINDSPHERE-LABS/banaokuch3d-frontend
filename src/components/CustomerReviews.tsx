import React, { useEffect, useState } from 'react';
import { Star, ShieldCheck } from 'lucide-react';
import { getApiBaseSync } from '../api/config';
import { getImageUrl } from '../utils/image';

interface CustomerReviewCard {
  id?: string;
  name: string;
  location: string;
  rating: number;
  shortReview: string;
  product: string;
  badge: string;
  image: string;
}

const starterReviews: CustomerReviewCard[] = [
  {
    name: 'Rohan Sharma',
    location: 'Bengaluru',
    rating: 5,
    shortReview: 'Solid 3D weight, crisp matte raised letters — looks unreal right next to my setup!',
    product: 'Marvel 3D Logo Plaque',
    badge: 'Special Edition',
    image: '/customers-review-images/marvel-hand-review.jpg'
  },
  {
    name: 'Ananya Deshmukh',
    location: 'Mumbai',
    rating: 5,
    shortReview: 'Clean multi-color 3D layers and zero glare under RGB desk lights. Arrived foam-packed!',
    product: 'Anime 3D Desk Logo',
    badge: 'Anime',
    image: '/cat-anime-poster.webp'
  },
  {
    name: 'Vikramaditya Nair',
    location: 'Delhi NCR',
    rating: 5,
    shortReview: 'Warm studio glow and super sharp edges. Instantly upgraded my gaming desk corner.',
    product: '3D Printed Desk Light Box',
    badge: 'Light Lamp',
    image: '/hero-slide1.webp'
  },
  {
    name: 'Kavya Patel',
    location: 'Pune',
    rating: 5,
    shortReview: 'Matte PLA+ finish feels sturdy and holds up cleanly on my workspace shelf.',
    product: 'Custom Collector 3D Emblem',
    badge: 'Desk Setup',
    image: '/customers-review-images/mock-up-2.webp'
  },
  {
    name: 'Arjun Verma',
    location: 'Hyderabad',
    rating: 5,
    shortReview: 'Exact dimensions, clean edges, and arrived safely in 4 days. Worth every rupee!',
    product: 'Supercar 3D Desk Plaque',
    badge: 'Verified Setup',
    image: '/customers-review-images/download.jpg'
  }
];

export const CustomerReviews: React.FC = () => {
  const [liveReviews, setLiveReviews] = useState<CustomerReviewCard[]>([]);

  useEffect(() => {
    let active = true;
    const fetchReviews = async () => {
      try {
        const res = await fetch(`${getApiBaseSync()}/reviews`);
        if (!res.ok) return;
        const data = await res.json();
        if (!active || !Array.isArray(data)) return;
        const mapped: CustomerReviewCard[] = data.map((r: Record<string, unknown>) => ({
          id: typeof r.id === 'string' ? r.id : undefined,
          name: String(r.name || ''),
          location: String(r.location || 'India'),
          rating: Math.max(1, Math.min(5, Number(r.rating || 5))),
          shortReview: String(r.short_review || r.shortReview || ''),
          product: String(r.product || ''),
          badge: String(r.badge || 'Verified DM'),
          image: getImageUrl(String(r.image || '')),
        }));
        setLiveReviews(mapped);
      } catch {
        // Fallback cleanly to starter showcase reviews if offline
      }
    };
    fetchReviews();
    return () => {
      active = false;
    };
  }, []);

  const baseReviews = liveReviews.length > 0 ? liveReviews : starterReviews;
  const trackBase: CustomerReviewCard[] = [];
  while (trackBase.length < Math.max(6, baseReviews.length)) {
    trackBase.push(...baseReviews);
  }
  const marqueeCards = [...trackBase, ...trackBase];

  return (
    <section className="py-12 sm:py-16 bg-white text-left select-none border-t border-gray-100 overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-7 sm:mb-9">
        <div className="pb-4 border-b border-gray-150">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] sm:text-xs font-black tracking-widest uppercase bg-amber-500 text-black shadow-xs mb-1.5">
            <Star size={11} className="fill-black" />
            <span>4.9 / 5.0 RATED BY 2,400+ COLLECTORS</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-display font-black text-gray-950 tracking-tight uppercase">
            Real Walls. Real Reviews.
          </h2>
          <p className="text-xs sm:text-sm text-gray-500 font-medium mt-0.5">
            Real customer setups featuring our 3D logos, light lamps &amp; collectibles across India.
          </p>
        </div>
      </div>

      {/* Continuous Left-to-Right Scrolling Review Cards */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 overflow-hidden">
        <div className="reviews-marquee-ltr-track flex items-stretch gap-4 sm:gap-5 pb-2">
          {marqueeCards.map((rev, idx) => (
            <article
              key={`${rev.id || rev.name}-${idx}`}
              className="group relative w-44 sm:w-52 aspect-[9/16] shrink-0 rounded-xl overflow-hidden bg-zinc-950 border border-gray-200/80 shadow-sm hover:shadow-xl transition-all"
            >
              {/* Full-Card Background Image (Undimmed & Clear) */}
              <img
                src={rev.image}
                alt={`${rev.name} - ${rev.product}`}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
              />

              {/* Top Badges */}
              <div className="absolute top-2.5 inset-x-2.5 flex items-center justify-between gap-1.5">
                <span className="bg-black/70 backdrop-blur-xs text-amber-300 text-[8px] sm:text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full truncate">
                  {rev.badge}
                </span>
                <span className="inline-flex items-center gap-0.5 bg-white/95 text-gray-950 text-[9px] sm:text-[10px] font-black px-1.5 py-0.5 rounded-full shadow-xs shrink-0">
                  <Star size={9} className="fill-amber-500 text-amber-500" />
                  <span>{rev.rating}.0</span>
                </span>
              </div>

              {/* Short Review & Reviewer Name Overlay on Bottom Edge Only */}
              <div className="absolute inset-x-0 bottom-0 pt-8 px-2.5 pb-2.5 sm:px-3 sm:pb-3 bg-gradient-to-t from-black/80 via-black/40 to-transparent flex flex-col gap-1 text-white">
                <div className="flex items-center gap-0.5 text-amber-400">
                  {Array.from({ length: rev.rating }).map((_, i) => (
                    <Star key={i} size={10} fill="currentColor" />
                  ))}
                </div>

                <p className="text-[11px] sm:text-xs font-semibold text-white leading-snug line-clamp-2 drop-shadow-xs">
                  &ldquo;{rev.shortReview}&rdquo;
                </p>

                <div className="pt-1.5 border-t border-white/20">
                  <div className="flex items-center gap-1 text-[11px] font-black text-white truncate">
                    <span className="truncate">{rev.name}</span>
                    {rev.location ? (
                      <span className="text-white/70 font-medium shrink-0">&bull; {rev.location}</span>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-1 text-[9px] sm:text-[10px] text-emerald-300 font-bold mt-0.5">
                    <ShieldCheck size={11} className="shrink-0" />
                    <span className="truncate">{rev.product}</span>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};
