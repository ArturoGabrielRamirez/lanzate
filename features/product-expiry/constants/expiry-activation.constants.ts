import { IMPORT_MAX_VARIANTS_PER_PRODUCT } from '@/features/product-import/constants/product-import.constants';

/** Branches per product the activation limits are sized for. */
const EXPIRY_ACTIVATION_BRANCHES_PER_PRODUCT = 4;

/**
 * Gaps are variant × branch, not variants. The limit covers the most variants a product can
 * have (IMPORT_MAX_VARIANTS_PER_PRODUCT = 250, product-import.constants.ts) in up to 4 branches:
 * 250 × 4 = 1000. A product above it gets `tooManyGaps` from the preview instead of a schema
 * rejection with no way out.
 */
export const EXPIRY_ACTIVATION_MAX_GAPS = IMPORT_MAX_VARIANTS_PER_PRODUCT * EXPIRY_ACTIVATION_BRANCHES_PER_PRODUCT;

/** Same sizing as the gaps: 1000 lots × ~9 columns ≈ 9000 parameters, far from the Postgres limit. */
export const EXPIRY_ACTIVATION_MAX_LOTS = IMPORT_MAX_VARIANTS_PER_PRODUCT * EXPIRY_ACTIVATION_BRANCHES_PER_PRODUCT;

/** Lots one variant × branch can be split into. */
export const EXPIRY_ACTIVATION_MAX_LOTS_PER_GAP = 50;

/** Longest batch code. */
export const EXPIRY_ACTIVATION_BATCH_CODE_MAX_LENGTH = 100;
