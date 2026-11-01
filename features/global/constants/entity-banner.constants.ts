/**
 * Scroll left over, past the point where the banner is fully compact, that a page needs for the
 * banner to compact at all. The compact banner is shorter, so the page gets shorter by that much;
 * if the page had less than this to spare it would end up too short to stay scrolled, and the
 * banner would grow back, grow the page and start over. A little more than the most a banner shrinks.
 */
export const ENTITY_BANNER_COMPACT_HEADROOM_PX = 80;
