/**
 * Colors of the public withdrawal page, taken from the store's theme variables
 * (`--sf-*`) so the page follows each store instead of the app's own palette.
 */

export const WITHDRAWAL_PAGE_MUTED_COLOR = 'color-mix(in srgb, var(--sf-text) 70%, transparent)'

/**
 * The card sets the background and the text color that the field labels inherit:
 * without them they take the app's own (dark background and white text in dark mode).
 */
export const WITHDRAWAL_PAGE_CARD_STYLE = {
  backgroundColor: 'var(--sf-bg)',
  borderColor: 'color-mix(in srgb, var(--sf-text) 12%, transparent)',
  color: 'var(--sf-text)',
}
