import { ENTITY_BANNER_COMPACT_HEADROOM_PX } from '@/features/global/constants/entity-banner.constants';

interface CanCompactOnScrollInput {
  /** Height of the whole page right now. */
  documentHeight: number;
  /** Height of the window. */
  viewportHeight: number;
  /** How much shorter the banner is right now than when the page is at the top. */
  shrunkBy: number;
  /** Scroll at which the banner is fully compact. */
  threshold: number;
}

/**
 * Whether a page can scroll far enough for its banner to compact without a loop. The room to
 * scroll is measured as if the banner were at full height (the shrink is added back), so the
 * answer does not change when the banner compacts.
 */
export function canCompactOnScroll({ documentHeight, viewportHeight, shrunkBy, threshold }: CanCompactOnScrollInput): boolean {
  const scrollRoom = documentHeight - viewportHeight + shrunkBy;
  return scrollRoom >= threshold + ENTITY_BANNER_COMPACT_HEADROOM_PX;
}
