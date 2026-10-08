'use client'

import { KeyboardShortcutsHelp } from '@/features/global/components/keyboard-shortcuts/keyboard-shortcuts-help'
import { useGlobalShortcuts } from '@/features/global/hooks/use-global-shortcuts'

function KeyboardShortcutsProvider() {
  const { helpOpen, setHelpOpen } = useGlobalShortcuts()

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
