/**
 * paymentNavActive
 *
 * Module-level flag that tracks whether the payment row navigator (activated with R)
 * is currently active — either at Level 1 (nav container focused, row selected) or
 * Level 2 (a field inside a row is focused).
 *
 * Checked by pos-checkout-form-content's onEscapeKeyDown to prevent the dialog from
 * closing when Escape should only exit the navigator, not the whole dialog.
 */
let active = false

export const paymentNavActive = {
  get: () => active,
  set: (v: boolean) => { active = v },
}
