/** Spring of the header's slide off/on screen. */
export const AUTO_HIDE_HEADER_SPRING = {
  type: 'spring' as const,
  stiffness: 300,
  damping: 30,
  mass: 0.8,
};

/** Minimum scroll delta (px) between ticks before the header reacts to direction. */
export const AUTO_HIDE_HEADER_SCROLL_DELTA_PX = 10;

/** Below this scroll offset (px) the header is always forced visible. */
export const AUTO_HIDE_HEADER_TOP_OFFSET_PX = 64;

/** Delay (ms) after an upward scroll before the header auto-hides again if idle. */
export const AUTO_HIDE_HEADER_DELAY_MS = 3000;
