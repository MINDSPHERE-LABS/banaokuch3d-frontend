import React, { useEffect, useState } from 'react';
import { Star, Pencil, MessageSquarePlus } from 'lucide-react';
import {
  fetchProductReviews,
  fetchProductReviewEligibility,
  submitProductReview,
  type VerifiedProductReview
} from '../api/products';

interface ProductRatingsReviewsProps {
  productId: string;
  token?: string | null;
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
  token
}) => {
  const [reviews, setReviews] = useState<VerifiedProductReview[]>([]);
  const [avgRating, setAvgRating] = useState<number>(0);
  const [reviewCount, setReviewCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);

  const [canReview, setCanReview] = useState<boolean>(false);
  const [alreadyReviewed, setAlreadyReviewed] = useState<boolean>(false);
  const [ownReviewId, setOwnReviewId] = useState<string | null>(null);

  const [showForm, setShowForm] = useState<boolean>(false);
  const [ratingInput, setRatingInput] = useState<number>(5);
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
      setOwnReviewId(null);
      return;
    }

    fetchProductReviewEligibility(productId, token)
      .then((res) => {
        if (!active) return;
        setCanReview(Boolean(res.can_review));
        setAlreadyReviewed(Boolean(res.already_reviewed));
        setOwnReviewId(res.existing_review?.id || null);
        if (res.existing_review) {
          setRatingInput(res.existing_review.rating || 5);
          setCommentInput(res.existing_review.comment || '');
        } else {
          setRatingInput(5);
          setCommentInput('');
        }
      })
      .catch(() => {
        if (!active) return;
        setCanReview(false);
        setAlreadyReviewed(false);
        setOwnReviewId(null);
      });

    return () => {
      active = false;
    };
  }, [productId, token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !canReview) return;
    if (commentInput.trim().length < 3) {
      setFeedbackMsg({ type: 'error', text: 'Please write at least 3 characters.' });
      return;
    }

    setSubmitting(true);
    setFeedbackMsg(null);
    try {
      const res = await submitProductReview(productId, token, {
        rating: ratingInput,
        comment: commentInput.trim()
      });
      setReviews((prev) => {
        const filtered = prev.filter((r) => r.user_id !== res.review.user_id);
        return [res.review, ...filtered];
      });
      setAvgRating(res.avg_rating);
      setReviewCount(res.review_count);
      setOwnReviewId(res.review.id);
      setAlreadyReviewed(true);
      setShowForm(false);
      setFeedbackMsg({
        type: 'success',
        text: alreadyReviewed ? 'Review updated.' : 'Review submitted.'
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
    <section className="border-t border-gray-100 pt-6 sm:pt-8 mt-2 text-left select-none">
      {/* Compact Header */}
      <div className="flex items-center justify-between gap-2 mb-3.5">
        <h3 className="text-base sm:text-xl font-display font-black text-gray-950 uppercase tracking-tight">
          Ratings &amp; Reviews
        </h3>

        {canReview && !alreadyReviewed && !showForm && (
          <button
            type="button"
            onClick={() => setShowForm(true)}
            className="px-3 py-1.5 rounded-lg bg-[#041E42] hover:bg-[#082a56] text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <MessageSquarePlus size={13} />
            <span>Write Review</span>
          </button>
        )}
      </div>

      {/* Minimal Rating Poll Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3.5 sm:gap-6 bg-[#faf9f6] border border-gray-200/80 rounded-xl p-3.5 sm:p-4 mb-4">
        <div className="flex sm:flex-col items-center sm:items-center justify-between sm:justify-center gap-2 sm:gap-0.5 sm:min-w-[110px] sm:border-r sm:border-gray-200 sm:pr-5">
          <div className="flex items-baseline gap-1">
            <span className="text-2xl sm:text-3xl font-display font-black text-gray-950">
              {reviewCount > 0 ? avgRating.toFixed(1) : '0.0'}
            </span>
            <span className="text-xs font-bold text-gray-400">/ 5</span>
          </div>
          <div className="flex items-center gap-0.5 text-amber-500">
            {[1, 2, 3, 4, 5].map((n) => (
              <Star
                key={n}
                size={12}
                fill={reviewCount > 0 && n <= Math.round(avgRating) ? 'currentColor' : 'none'}
                className={reviewCount > 0 && n <= Math.round(avgRating) ? 'text-amber-500' : 'text-gray-300'}
              />
            ))}
          </div>
          <span className="text-[11px] font-semibold text-gray-500">
            {reviewCount} {reviewCount === 1 ? 'review' : 'reviews'}
          </span>
        </div>

        <div className="flex-1 grid grid-cols-1 gap-1">
          {starCounts.map(({ star, count, pct }) => (
            <div key={star} className="flex items-center gap-2 text-[11px]">
              <span className="w-7 font-bold text-gray-700 flex items-center gap-0.5 shrink-0">
                {star}
                <Star size={10} className="fill-amber-400 text-amber-400" />
              </span>
              <div className="flex-1 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-amber-400 rounded-full transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span className="w-6 text-right font-semibold text-gray-500 tabular-nums shrink-0">{count}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Feedback Banner */}
      {feedbackMsg && (
        <div
          className={`mb-3.5 px-3.5 py-2 rounded-lg border text-xs font-bold ${
            feedbackMsg.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {feedbackMsg.text}
        </div>
      )}

      {/* Minimal Single-Input Review Form (Verified Buyers Only) */}
      {canReview && showForm && (
        <form
          onSubmit={handleSubmit}
          className="mb-4 bg-white border border-gray-200 rounded-xl p-3.5 sm:p-4 flex flex-col gap-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRatingInput(star)}
                  className="p-0.5 cursor-pointer"
                  aria-label={`Rate ${star} stars`}
                >
                  <Star
                    size={20}
                    fill={star <= ratingInput ? 'currentColor' : 'none'}
                    className={star <= ratingInput ? 'text-amber-500' : 'text-gray-300'}
                  />
                </button>
              ))}
              <span className="ml-1.5 text-xs font-bold text-gray-700">{ratingInput}.0</span>
            </div>
          </div>

          <textarea
            required
            rows={2}
            maxLength={1500}
            value={commentInput}
            onChange={(e) => setCommentInput(e.target.value)}
            placeholder="Write your review..."
            className="w-full px-3 py-2 rounded-lg border border-gray-200 text-xs font-medium text-gray-900 focus:outline-none focus:ring-1 focus:ring-black"
          />

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-3 py-1.5 rounded-lg border border-gray-200 text-[11px] font-bold text-gray-600 hover:bg-gray-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-1.5 rounded-lg bg-black hover:bg-gray-800 disabled:opacity-60 text-white text-[11px] font-black uppercase tracking-wider cursor-pointer"
            >
              {submitting ? 'Saving...' : alreadyReviewed ? 'Update' : 'Submit'}
            </button>
          </div>
        </form>
      )}

      {/* Buyer Reviews List */}
      {loading ? (
        <div className="py-4 text-center text-xs font-medium text-gray-400">
          Loading reviews...
        </div>
      ) : reviews.length === 0 ? (
        <div className="bg-white border border-dashed border-gray-200 rounded-xl py-4 px-3 text-center">
          <p className="text-xs font-semibold text-gray-500">No reviews yet for this product.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3">
          {reviews.map((rev) => {
            const isOwnReview = Boolean(canReview && ownReviewId && rev.id === ownReviewId);
            return (
              <article
                key={rev.id}
                className="bg-white border border-gray-200/80 rounded-xl p-3 sm:p-3.5 flex flex-col gap-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-0.5 text-amber-500">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star
                        key={n}
                        size={12}
                        fill={n <= rev.rating ? 'currentColor' : 'none'}
                        className={n <= rev.rating ? 'text-amber-500' : 'text-gray-300'}
                      />
                    ))}
                  </div>
                  {isOwnReview && (
                    <button
                      type="button"
                      onClick={() => {
                        setRatingInput(rev.rating || 5);
                        setCommentInput(rev.comment || '');
                        setShowForm(true);
                      }}
                      className="p-1 rounded-md text-gray-500 hover:text-black hover:bg-gray-100 transition-colors cursor-pointer"
                      title="Edit your rating & review"
                      aria-label="Edit your rating and review"
                    >
                      <Pencil size={13} />
                    </button>
                  )}
                </div>

                <p className="text-xs text-gray-700 leading-snug select-text">{rev.comment}</p>

                <div className="flex items-center justify-between pt-1.5 border-t border-gray-100 text-[10.5px] text-gray-500 font-medium">
                  <span className="font-bold text-gray-800">{rev.author_name}</span>
                  <span>{formatReviewDate(rev.created_at)}</span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
