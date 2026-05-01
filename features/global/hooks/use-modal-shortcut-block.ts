'use client'

import { useEffect } from 'react'

import { modalDepth } from '@/features/global/stores/modal-depth'

/**
 * useModalShortcutBlock
 *
 * Call this inside any dialog/sheet/drawer content component.
 * Increments the global modal counter on mount and decrements on unmount,
 * causing global shortcuts (N, D, T, P, H, etc.) to be suppressed while open.
 *
 * @example
 * function MyDialogContent() {
 *   useModalShortcutBlock()
 *   ...
 * }
 */
export function useModalShortcutBlock() {
  useEffect(() => {
    modalDepth.push()
    return () => { modalDepth.pop() }
  }, [])
}
