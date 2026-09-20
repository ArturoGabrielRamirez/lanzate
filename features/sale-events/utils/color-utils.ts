/**
 * Color Utilities — WCAG Contrast and Luminance Shift
 *
 * Pure helper functions for computing accessible text colors and
 * deriving luminance-shifted accent colors from a given hex value.
 * No side effects; no project imports.
 */

// ─── WCAG contrast text color ─────────────────────────────────────────────────

/**
 * Returns '#ffffff' or '#000000' depending on which yields a contrast
 * ratio ≥ 4.5:1 against the given background hex color.
 *
 * Implements the WCAG 2.1 relative luminance formula:
 *   L = 0.2126 * R + 0.7152 * G + 0.0722 * B
 * where each channel is linearised from the 0–1 sRGB value.
 */
export function getContrastTextColor(hex: string): '#ffffff' | '#000000' {
  const { r, g, b } = parseHex(hex);

  const toLinear = (channel: number): number => {
    const sRGB = channel / 255;
    return sRGB <= 0.04045 ? sRGB / 12.92 : Math.pow((sRGB + 0.055) / 1.055, 2.4);
  };

  const L = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);

  // Contrast ratio with white: (1 + 0.05) / (L + 0.05)
  // Contrast ratio with black: (L + 0.05) / (0 + 0.05)
  const contrastWithWhite = 1.05 / (L + 0.05);
  const contrastWithBlack = (L + 0.05) / 0.05;

  return contrastWithWhite >= contrastWithBlack ? '#ffffff' : '#000000';
}

// ─── Luminance shift ──────────────────────────────────────────────────────────

/**
 * Shifts each RGB channel of a hex color by `amount` (−255 to +255).
 * Positive amount lightens; negative amount darkens.
 * Channels are clamped to 0–255.
 *
 * Use ±40 as the default accent shift for subtle decorative elements.
 */
export function shiftColorLuminance(hex: string, amount: number): string {
  const { r, g, b } = parseHex(hex);

  const clamp = (v: number): number => Math.min(255, Math.max(0, v));

  const newR = clamp(r + amount);
  const newG = clamp(g + amount);
  const newB = clamp(b + amount);

  return toHex(newR, newG, newB);
}

// ─── Private helpers ──────────────────────────────────────────────────────────

function parseHex(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean;
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
}

function toHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  );
}
