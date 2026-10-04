/**
 * Create Product Form Constants
 *
 * Constants for the multi-step product creation form.
 */

import { MEDIA_CONFIGS } from '@/features/global/types/media.types';
import { PRODUCT_DEFAULT_STATUS } from '@/features/products/constants/product-status.constants';
import type { CreateProductFormState } from '@/features/products/types';

/** Maximum number of images allowed per product */
export const PRODUCT_MAX_IMAGES = 8;

/** Media upload config for product images (derived from global MEDIA_CONFIGS) */
export const PRODUCT_IMAGE_CONFIG = MEDIA_CONFIGS['product-image'];

/**
 * Total number of steps in the create product form
 *
 * Steps:
 * 1. Basic Info - name, description, slug, brand, status, SEO
 * 2. Media - product images
 * 3. Options/Variants - attributes and variant combinations
 * 4. Type Specific - physical vs digital product settings
 * 5. Configurations - inventory, pricing, promotions
 */
export const CREATE_PRODUCT_TOTAL_STEPS = 5;

/**
 * Initial form values for product creation
 */
export const CREATE_PRODUCT_INITIAL_VALUES: CreateProductFormState = {
  basicInfo: {
    name: "",
    description: undefined,
    slug: "",
    brand: undefined,
    status: PRODUCT_DEFAULT_STATUS,
    isDigital: false,
    isFeatured: false,
    isNew: false,
    isOnSale: false,
    allowPromotions: true,
    trackInventory: true,
    seoTitle: undefined,
    seoDescription: undefined,
    urlSlug: undefined,
    ogImageUrl: undefined,
  },
  media: {
    images: [],
  },
  variants: {
    hasVariants: false,
    options: [],
    variants: [],
    simpleVariant: {
      price: null,
      stock: null,
      barcode: "",
      sku: "",
    },
  },
  configurations: {
    isDigital: false,
    trackInventory: true,
    isFeatured: false,
    isNew: true,
    isOnSale: false,
    allowPromotions: true,
    tracksExpiry: false,
    initialBatch: null,
    digital: null,
    physical: {
      weight: null,
      weightUnit: "kg",
      width: null,
      widthUnit: "cm",
      height: null,
      heightUnit: "cm",
      depth: null,
      depthUnit: "cm",
    },
  },
};
