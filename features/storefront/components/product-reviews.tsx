/**
 * Product Reviews Component
 *
 * Component for displaying product reviews with ratings.
 * Uses React 19 hooks for state management.
 *
 * Features:
 * - Review list with pagination
 * - Average rating summary
 * - Star rating display
 * - Filter by rating
 */

"use client";

import { Star, StarHalf } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useCallback } from 'react';

import { formatNumber } from "@/features/global/utils";
import { getProductReviewsAction } from '@/features/products/actions/get-product-reviews.action';
import { PRODUCT_DEFAULT_PAGE_SIZE } from '@/features/products/constants';
import type { ProductReviewWithUser } from '@/features/products/types/product.types';
import { cn } from '@/features/shadcn/utils/cn';
import { StorefrontButton } from '@/features/storefront/components/ui/storefront-button';
import { StorefrontText } from '@/features/storefront/components/ui/storefront-text';
import {
  STOREFRONT_BORDER_COLOR,
  STOREFRONT_BORDER_STYLE,
  STOREFRONT_MUTED_TEXT_STYLE,
  STOREFRONT_TEXT_COLOR,
} from '@/features/storefront/constants/storefront-ui.constants';
import type { ProductReviewsProps, ReviewSummaryProps } from '@/features/storefront/types/product-detail.types';

/**
 * Star rating component
 */
function StarRating({ rating, size = 16 }: { rating: number; size?: number }) {
  const fullStars = Math.floor(rating);
  const hasHalfStar = rating % 1 >= 0.5;
  const emptyStars = 5 - fullStars - (hasHalfStar ? 1 : 0);

  return (
    <div className="flex items-center gap-1">
      {/* Full stars */}
      {Array.from({ length: fullStars }).map((_, i) => (
        <Star key={`full-${i}`} size={size} className="fill-yellow-400 text-yellow-400" />
      ))}

      {/* Half star */}
      {hasHalfStar && (
        <StarHalf size={size} className="fill-yellow-400 text-yellow-400" />
      )}

      {/* Empty stars */}
      {Array.from({ length: emptyStars }).map((_, i) => (
        <Star key={`empty-${i}`} size={size} style={{ color: STOREFRONT_BORDER_COLOR }} />
      ))}
    </div>
  );
}

/**
 * Review summary component
 */
function ReviewSummary({ averageRating, totalReviews, className = "" }: ReviewSummaryProps) {
  const t = useTranslations("products.reviews");
  return (
    <div className={cn("flex items-center gap-4 text-sm", className)}>
      <div className="flex items-center gap-2">
        <StarRating rating={averageRating} />
        <span className="font-medium" style={{ color: STOREFRONT_TEXT_COLOR }}>
          {formatNumber(averageRating, { maximumFractionDigits: 1, minimumFractionDigits: 1 })}
        </span>
      </div>

      <span style={STOREFRONT_MUTED_TEXT_STYLE}>
        ({totalReviews} {totalReviews === 1 ? t("single") : t("plural")})
      </span>
    </div>
  );
}

/**
 * Individual review component
 */
function ReviewItem({
  review,
  isLast = false
}: {
  review: ProductReviewWithUser;
  isLast?: boolean;
}) {
  const t = useTranslations("products.reviews");
  // A deleted account's row is never removed, only anonymized (username ->
  // `deleted_<cuid>`) — without this check the raw placeholder would render
  // as the review's author name instead of falling back to "anonymous"
  // (docs/account-store-branch-lifecycle.md §7, #31).
  const authorName =
    !review.user || review.user.isAnonymized ? t("anonymous") : review.user.username;
  return (
    <div
      className={cn("border-b pb-4", !isLast && "border-b-0")}
      style={STOREFRONT_BORDER_STYLE}
    >
      <div className="flex items-start gap-3 mb-2">
        <StarRating rating={review.rating} size={14} />
        <div className="flex-1">
          <h4 className="font-medium" style={{ color: STOREFRONT_TEXT_COLOR }}>
            {review.title}
          </h4>
          <StorefrontText size="xs" muted className="text-sm">
            {t("by", { name: authorName })}
          </StorefrontText>
        </div>
        <time className="text-sm" style={STOREFRONT_MUTED_TEXT_STYLE} dateTime={review.createdAt.toISOString()}>
          {review.createdAt.toLocaleDateString('es-ES', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
          })}
        </time>
      </div>

      {review.body && (
        <div className="prose prose-sm max-w-none">
          <p>{review.body}</p>
        </div>
      )}
    </div>
  );
}

/**
 * Product reviews list component
 */
export function ProductReviews({
  productId,
  initialReviews = [],
  averageRating = 0,
  totalReviews = 0,
  className = ""
}: ProductReviewsProps) {
  const t = useTranslations("products.reviews");
  const [reviews, setReviews] = useState(initialReviews);
  const [loadingMore, setLoadingMore] = useState(false);
  const hasMore = reviews.length < totalReviews;

  const handleLoadMore = useCallback(async () => {
    if (loadingMore || !hasMore) return;

    setLoadingMore(true);

    try {
      const nextPage = Math.floor(reviews.length / PRODUCT_DEFAULT_PAGE_SIZE) + 1;
      const response = await getProductReviewsAction(productId, nextPage, PRODUCT_DEFAULT_PAGE_SIZE);
      if (!response.hasError && response.payload) {
        const { reviews: nextReviews } = response.payload;
        setReviews(prev => [...prev, ...nextReviews]);
      }
    } catch (error) {
      console.error('Error loading more reviews:', error);
    } finally {
      setLoadingMore(false);
    }
  }, [productId, loadingMore, hasMore, reviews.length]);

  return (
    <div className={className}>
      {/* Summary */}
      {totalReviews > 0 && (
        <div className="mb-6">
          <ReviewSummary
            averageRating={averageRating}
            totalReviews={totalReviews}
          />
        </div>
      )}

      {/* Reviews List */}
      <div className="space-y-6">
        {reviews.length === 0 ? (
          <div className="text-center py-8">
            <p style={STOREFRONT_MUTED_TEXT_STYLE}>
              {t("noReviewsText")}
            </p>
            <StorefrontText size="xs" muted className="text-sm mt-2">
              {t("beFirst")}
            </StorefrontText>
          </div>
        ) : (
          reviews.map((review, index) => (
            <ReviewItem
              key={review.id}
              review={review}
              isLast={index === reviews.length - 1}
            />
          ))
        )}
      </div>

      {/* Load More Button */}
      {hasMore && reviews.length > 0 && (
        <div className="text-center mt-6">
          <StorefrontButton
            variant="outline"
            onClick={handleLoadMore}
            disabled={loadingMore}
          >
            {loadingMore ? t("loadingMore") : t("loadMore")}
          </StorefrontButton>
        </div>
      )}
    </div>
  );
}
