/**
 * Facet Constants
 *
 * Tuning knobs for the storefront's dynamic attribute-filter sidebar.
 * Not store-configurable in v1 — see docs/plan for rationale.
 */

/** Minimum fraction of the current filtered result set an attribute must appear on to surface as a facet. */
export const FACET_MIN_COVERAGE = 0.15;

/** Hard cap on qualifying facet groups shown, bounding Phase 2 query fan-out and sidebar height. */
export const FACET_MAX_GROUPS = 8;

/** Hard cap on values shown per facet group before a "show more" affordance. */
export const FACET_MAX_VALUES_PER_GROUP = 12;
