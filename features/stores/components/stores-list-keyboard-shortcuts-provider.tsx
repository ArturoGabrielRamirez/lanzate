'use client'

import { useRef } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'

import { CreateStoreForm } from '@/features/stores/components/create-store-form'

/**
 * StoresListKeyboardShortcutsProvider
 *
 * Registers the N shortcut (Nueva tienda) for the stores list page.
 * The 1-5 shortcuts for opening stores are already handled by StoresGrid
 * via useKeyboardShortcuts({ isInDashboard: true }).
 *
 * Uses a hidden CreateStoreForm with a button ref so the N key can
 * programmatically open the dialog without prop-drilling into StoresGrid.
 */
export function StoresListKeyboardShortcutsProvider() {
  const triggerRef = useRef<HTMLButtonElement>(null)

  useHotkeys('n', (e) => {
    e.preventDefault()
    triggerRef.current?.click()
  }, { enableOnFormTags: false })

  return (
    <div className="hidden">
      {/* Exception: hidden trigger (no UI) that the keyboard shortcut clicks to open the create dialog */}
      <CreateStoreForm trigger={<button ref={triggerRef} aria-hidden tabIndex={-1} />} />
    </div>
  )
}
