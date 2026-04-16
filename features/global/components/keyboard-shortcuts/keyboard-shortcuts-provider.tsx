'use client'

import { KeyboardShortcutsHelp } from '@/features/global/components/keyboard-shortcuts/keyboard-shortcuts-help'
import { useGlobalShortcuts } from '@/features/global/hooks/use-global-shortcuts'
import { useKeyboardShortcutsStore } from '@/features/global/stores/keyboard-shortcuts-store'

function KeyboardShortcutsProvider() {
  const { hintMode } = useKeyboardShortcutsStore()
  const { helpOpen, setHelpOpen } = useGlobalShortcuts({ disabled: hintMode === 'disabled' })

  return (
    <>
      <KeyboardShortcutsHelp
        open={helpOpen}
        onOpenChange={setHelpOpen}
      />
    </>
  )
}

export { KeyboardShortcutsProvider }
