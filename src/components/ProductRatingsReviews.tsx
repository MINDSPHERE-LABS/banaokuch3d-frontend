import React, { useEffect, useState } from 'react';
import { Star, ShieldCheck, Lock, MessageSquarePlus, CheckCircle2 } from 'lucide-react';
import {
  fetchProductReviews,
  fetchProductReviewEligibility,
  submitProductReview,
  type VerifiedProductReview
} from '../api/products';

interface ProductRatingsReviewsProps {
  productId: string;
  productTitle: string;
  token?: string | null;
  onRequireAuth?: () => void;
}

const formatReviewDate = (iso: string): string => {
  if (!iso) return '';
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return '';
    return dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch {
    return '';
  }
};

export const ProductRatingsReviews: React.FC<ProductRatingsReviewsProps> = ({
  productId,
  productTitle,
  token,
  onRequireAuth
}) => {
  const [reviews, setReviews] = useState<VerifiedProductReview[]>([]);
  const [avgRating, setAvgRating] = useState<number>(0);
  const [reviewCount, setReviewCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);

  const [canReview, setCanReview] = useState<boolean>(false);
  const [alreadyReviewed, setAlreadyReviewed] = useState<boolean>(false);
  const [checkingEligibility, setCheckingEligibility] = useState<boolean>(false);

  const [showForm, setShowForm] = useState<boolean>(false);
  const [ratingInput, setRatingInput] = useState<number>(5);
  const [titleInput, setTitleInput] = useState<string>('');
  const [commentInput, setCommentInput] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setFeedbackMsg(null);
    setShowForm(false);

    fetchProductReviews(productId)
      .then((bundle) => {
        if (!active) return;
        setReviews(Array.isArray(bundle.reviews) ? bundle.reviews : []);
        setAvgRating(Number(bundle.avg_rating || 0));
        setReviewCount(Number(bundle.review_count || 0));
      })
      .catch(() => {
        if (!active) return;
        setReviews([]);
        setAvgRating(0);
        setReviewCount(0);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [productId]);

  useEffect(() => {
    let active = true;
    if (!token || !productId) {
      setCanReview(false);
      setAlreadyReviewed(false);
      return;
    }

    setCheckingEligibility(true);
    fetchProductReviewEligibility(productId, token)
      .then((res) => {
        if (!active) return;
        setCanReview(Boolean(res.can_review));
        setAlreadyReviewed(Boolean(res.already_reviewed));
        if (res.existing_review) {
          setRatingInput(res.existing_review.rating || 5);
          setTitleInput(res.existing_review.title || '');
          setCommentInput(res.existing_review.comment || '');
        } else {
          setRatingInput(5);
          setTitleInput('');
          setCommentInput('');
        }
      })
      .catch(() => {
        if (!active) return;
        setCanReview(false);
        setAlreadyReviewed(false);
      })
      .finally(() => {
        if (active) setCheckingEligibility(false);
      });

    return () => {
      active = false;
    };
  }, [productId, token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !canReview) return;
    if (commentInput.trim().length < 3) {
      setFeedbackMsg({ type: 'error', text: 'Please write at least 3 characters in your review.' });
      return;
    }

    setSubmitting(true);
    setFeedbackMsg(null);
    try {
      const res = await submitProductReview(productId, token, {
        rating: ratingInput,
        title: titleInput.trim() || undefined,
        comment: commentInput.trim()
      });
      setReviews((prev) => {
        const filtered = prev.filter((r) => r.user_id !== res.review.user_id);
        return [res.review, ...filtered];
      });
      setAvgRating(res.avg_rating);
      setReviewCount(res.review_count);
      setAlreadyReviewed(true);
      setShowForm(false);
      setFeedbackMsg({
        type: 'success',
        text: alreadyReviewed ? 'Your verified purchase review has been updated!' : 'Thank you! Your verified purchase review is live.'
      });
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } }; message?: string })?.response?.data?.detail ||
        (err as { message?: string })?.message ||
        'Could not submit review.';
      setFeedbackMsg({ type: 'error', text: msg });
    } finally {
      setSubmitting(false);
    }
  };

  const starCounts = [5, 4, 3, 2, 1].map((star) => {
    const count = reviews.filter((r) => Math.round(r.rating) === star).length;
    const pct = reviewCount > 0 ? Math.round((count / reviewCount) * 100) : 0;
    return { star, count, pct };
  });

  return (
    <section className="border-t border-gray-100 pt-10 mt-4 text-left select-none">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full mb-2">
            <ShieldCheck size={12} />
            <span>Verified Buyers Only</span>
          </div>
          <h3 className="text-xl sm:text-2xl font-display font-black text-gray-950 uppercase tracking-tight">
            Ratings &amp; Reviews
          </h3>
          <p className="text-xs sm:text-sm text-gray-500 font-medium mt-0.5">
            Ratings and reviews for <span className="font-bold text-gray-800">{productTitle}</span> from verified buyers only.
          </p>
        </div>

        {canReview ? (
          <button
            type="button"
            onClick={() => setShowForm((prev) => !prev)}
            className="px-4 py-2.5 rounded-xl bg-[#041E42] hover:bg-[#082a56] text-white text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
          >
            <MessageSquarePlus size={15} />
            <span>{alreadyReviewed ? 'Edit Your Review' : 'Write a Review'}</span>
          </button>
        ) : null}
      </div>

      {/* Rating Summary + Distribution Card */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 bg-[#faf9f6] border border-gray-200/80 rounded-2xl p-5 mb-6">
        <div className="md:col-span-4 flex flex-col justify-center items-start md:items-center md:text-center md:border-r md:border-gray-200 md:pr-4">
          <div className="flex items-baseline gap-1.5">
            <span className="text-4xl font-display font-black text-gray-950">
              {reviewCount > 0 ? avgRating.toFixed(1) : '0.0'}
            </span>
            <span className="text-sm font-bold text-gray-400">/ 5</span>
          </div>
          <div className="flex items-center gap-1 my-1.5 text-amber-500">
            {[1, 2, 3, 4, 5].map((n) => (
              <Star
                key={n}
                size={16}
                fill={reviewCount > 0 && n <= Math.round(avgRating) ? 'currentColor' : 'none'}
                className={reviewCount > 0 && n <= Math.round(avgRating) ? 'text-amber-500' : 'text-gray-300'}
              />
            ))}
          </div>
          <span className="text-xs font-bold text-gray-600">
            {reviewCount === 1 ? '1 Verified Purchase Review' : `${reviewCount} Verified Purchase Reviews`}
          </span>
        </div>

        <div className="md:col-span-5 flex flex-col justify-center gap-1.5">
          {starCounts.map(({ star, count, pct }) => (
            <div key={star} className="flex items-center gap-2 text-xs">
              <span className="w-8 font-bold text-gray-700 flex items-center gap-0.5 shrink-0">
                {star}
                <Star size={11} className="fill-amber-400 text-amber-400" />
              </span>
              <div className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-amber-400 rounded-full transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span className="w-8 text-right font-semibold text-gray-500 tabular-nums shrink-0">{count}</span>
            </div>
          ))}
        </div>

        <div className="md:col-span-3 flex flex-col justify-center items-start bg-white border border-gray-200/80 rounded-xl p-3.5 gap-2">
          {checkingEligibility ? (
            <span className="text-xs font-semibold text-gray-500">Checking purchase eligibility...</span>
          ) : canReview ? (
            <>
              <div className="flex items-center gap-1.5 text-emerald-700 text-xs font-black">
                <CheckCircle2 size={15} />
                <span>Verified Buyer</span>
              </div>
              <p className="text-[11px] text-gray-600 leading-snug">
                You purchased this item. Share your experience with fellow collectors.
              </p>
            </>
          ) : (
            <>
              <div className="flex items-center gap-1.5 text-gray-800 text-xs font-black">
                <Lock size={14} className="text-gray-600" />
                <span>Verified Buyers Only</span>
              </div>
              <p className="text-[11px] text-gray-500 leading-snug">
                {token
                  ? 'Only customers who have purchased this product can rate & review it.'
                  : 'Sign in with the WhatsApp account used to buy this product to leave a review.'}
              </p>
              {!token && onRequireAuth && (
                <button
                  type="button"
                  onClick={onRequireAuth}
                  className="mt-0.5 text-[11px] font-black text-[#041E42] underline underline-offset-2 hover:text-black cursor-pointer"
                >
                  Sign In to Check Eligibility &rarr;
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Feedback Banner */}
      {feedbackMsg && (
        <div
          className={`mb-5 px-4 py-3 rounded-xl border text-xs font-bold ${
            feedbackMsg.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {feedbackMsg.text}
        </div>
      )}

      {/* Verified Buyer Review Submission Form */}
      {canReview && showForm && (
        <form
          onSubmit={handleSubmit}
          className="mb-6 bg-white border border-gray-200 rounded-2xl p-5 shadow-xs flex flex-col gap-4"
        >
          <div>
            <label className="block text-xs font-black uppercase tracking-wider text-gray-700 mb-2">
              Your Rating *
            </label>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRatingInput(star)}
                  className="p-1 cursor-pointer transition-transform hover:scale-110"
                  aria-label={`Rate ${star} stars`}
                >
                  <Star
                    size={24}
                    fill={star <= ratingInput ? 'currentColor' : 'none'}
                    className={star <= ratingInput ? 'text-amber-500' : 'text-gray-300'}
                  />
                </button>
              ))}
              <span className="ml-2 text-xs font-bold text-gray-700">{ratingInput}.0 / 5</span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-black uppercase tracking-wider text-gray-700 mb-1.5">
              Headline (Optional)
            </label>
            <input
              type="text"
              maxLength={120}
              value={titleInput}
              onChange={(e) => setTitleInput(e.target.value)}
              placeholder="e.g. Crisp 3D finish & looks awesome on my desk"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs font-medium text-gray-900 focus:outline-none focus:ring-1 focus:ring-black"
            />
          </div>

          <div>
            <label className="block text-xs font-black uppercase tracking-wider text-gray-700 mb-1.5">
              Your Review *
            </label>
            <textarea
              required
              rows={3}
              maxLength={1500}
              value={commentInput}
              onChange={(e) => setCommentInput(e.target.value)}
              placeholder="Share build quality, dimensions, finishing, and setup look..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs font-medium text-gray-900 focus:outline-none focus:ring-1 focus:ring-black"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-600 hover:bg-gray-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-xl bg-black hover:bg-gray-800 disabled:opacity-60 text-white text-xs font-black uppercase tracking-wider cursor-pointer"
            >
              {submitting ? 'Submitting...' : alreadyReviewed ? 'Update Verified Review' : 'Submit Review'}
            </button>
          </div>
        </form>
      )}

      {/* Reviews List */}
      {loading ? (
        <div className="py-8 text-center text-xs font-semibold text-gray-400">
          Loading verified buyer reviews...
        </div>
      ) : reviews.length === 0 ? (
        <div className="bg-white border border-dashed border-gray-200 rounded-2xl p-6 text-center">
          <p className="text-xs sm:text-sm font-bold text-gray-800">No verified purchase reviews yet</p>
          <p className="text-xs text-gray-500 mt-1">
            Only verified customers who purchase this product can rate and review it.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {reviews.map((rev) => (
            <article
              key={rev.id}
              className="bg-white border border-gray-200/80 rounded-2xl p-4 sm:p-5 flex flex-col gap-2.5 shadow-2xs"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-0.5 text-amber-500">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star
                      key={n}
                      size={13}
                      fill={n <= rev.rating ? 'currentColor' : 'none'}
                      className={n <= rev.rating ? 'text-amber-500' : 'text-gray-300'}
                    />
                  ))}
                </div>
                <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                  <ShieldCheck size={11} />
                  <span>Verified Purchase</span>
                </span>
              </div>

              {rev.title ? (
                <h4 className="text-xs sm:text-sm font-black text-gray-950">{rev.title}</h4>
              ) : null}

              <p className="text-xs text-gray-700 leading-relaxed select-text">{rev.comment}</p>

              <div className="flex items-center justify-between pt-2 border-t border-gray-100 text-[11px] text-gray-500 font-semibold">
                <span className="font-bold text-gray-800">{rev.author_name}</span>
                <span>{formatReviewDate(rev.created_at)}</span>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
};
