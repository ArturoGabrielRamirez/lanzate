/**
 * modalDepth
 *
 * Module-level counter that tracks how many modals/dialogs are currently open.
 * Because this runs client-side only, a plain module variable is safe (no SSR sharing).
 *
 * Global shortcuts (use-global-shortcuts.ts) check depth > 0 to suppress navigation
 * shortcuts while any modal is open.
 *
 * Usage:
 *   Call `useModalShortcutBlock()` inside any dialog content component.
 *   It increments on mount and decrements on unmount automatically.
 */
let depth = 0

export const modalDepth = {
  get: () => depth,
  push: () => { depth++ },
  pop: () => { depth = Math.max(0, depth - 1) },
}
