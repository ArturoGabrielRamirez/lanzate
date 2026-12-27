import type { ProductReviewWithUser } from '@/features/products/types/product.types'

import type { ProductImage } from '@prisma/client'

/** Props of the reviews block of the public product page. */
export interface ProductReviewsProps {
  productId: string
  initialReviews?: ProductReviewWithUser[]
  averageRating?: number
  totalReviews?: number
  className?: string
}

/** Props of the average rating and review count line. */
export interface ReviewSummaryProps {
  averageRating: number
  totalReviews: number
  className?: string
}

/** Props of the image gallery of the public product page. */
export interface StorefrontImageGalleryProps {
  images: ProductImage[]
  productName: string
  className?: string
  /** Aspect ratio of the main image. Defaults to "square". */
  aspectRatio?: 'square' | 'video'
}
