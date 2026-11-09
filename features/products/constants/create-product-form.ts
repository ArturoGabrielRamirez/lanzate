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
 * 3. Options/Variants - attributes, variant combinations, physical vs digital, inventory/expiry tracking
 * 4. Configurations - featured, new, promotions
 */
export const CREATE_PRODUCT_TOTAL_STEPS = 4;

/**
 * Number of each step of the product form, for opening it directly on one of them
 * (`initialStep` of EditProductForm). Where each field lives:
 * - BASIC_INFO: name, description, status, brand, SEO
 * - OPTIONS_VARIANTS: type (physical / digital), options, variants, price, stock, inventory tracking
 * - CONFIGURATIONS: featured, new, promotions
 */
export const PRODUCT_FORM_STEPS = {
  BASIC_INFO: 1,
  MEDIA: 2,
  OPTIONS_VARIANTS: 3,
  CONFIGURATIONS: 4,
} as const;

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
    removedCombinations: [],
    simpleVariant: {
      price: null,
      stock: 0,
      barcode: "",
      sku: "",
    },
  },
  configurations: {
    isDigital: false,
    trackInventory: true,
    isFeatured: false,
    isNew: true,
    allowPromotions: true,
    tracksExpiry: false,
    initialBatch: null,
    initialStockBranchId: null,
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

/**
 * Placeholders the loading skeleton of the edit form draws for a section that has no skeleton of
 * its own (Options and Configurations): two rows of two fields. Short on purpose, so it does not
 * promise more than what shows up.
 */
export const EDIT_PRODUCT_SKELETON_GENERIC_FIELDS = 4;
