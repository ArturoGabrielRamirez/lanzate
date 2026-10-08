/**
 * paymentCellFocus
 *
 * Module-level flag that tracks whether any payment row cell (method or amount)
 * currently has focus. Checked by pos-checkout-form-content's onEscapeKeyDown
 * to prevent the dialog from closing when Escape is pressed inside a payment cell.
 *
 * Radix DismissableLayer listens for Escape in capture phase (fires before our handlers),
 * so we set this flag in onFocus (synchronously before any keydown) and clear it in
 * onBlur (after Radix has already seen the Escape and was blocked by onEscapeKeyDown).
 */
let focused = false

export const paymentCellFocus = {
  get: () => focused,
  set: (v: boolean) => { focused = v },
}
