'use client'

import { Keyboard, KeyboardOff, ScanEye } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Button } from '@/features/global/components/button/button'
import { useKeyboardShortcutsStore } from '@/features/global/stores/keyboard-shortcuts-store'
import type { ShortcutsToggleProps } from '@/features/global/types/keyboard-shortcuts.types'
import { ONBOARDING_IDS } from '@/features/onboarding/constants/onboarding-ids'

/**
 * ShortcutsToggle
 *
 * Cycles through hint modes: bar → inline → disabled.
 * - bar     : Keyboard icon, default variant (contextual bar)
 * - inline  : ScanEye icon, outline variant (all hints visible inline)
 * - disabled: KeyboardOff icon, destructive variant (everything off)
 */
function ShortcutsToggle({ className }: ShortcutsToggleProps) {
  const { hintMode, toggleHintMode } = useKeyboardShortcutsStore()
  const t = useTranslations('shortcuts')

  const modeConfig = {
    bar: {
      icon: Keyboard,
      variant: 'default',
      label: t('hintModes.bar'),
    },
    inline: {
      icon: ScanEye,
      variant: 'outline',
      label: t('hintModes.inline'),
    },
    disabled: {
      icon: KeyboardOff,
      variant: 'destructive',
      label: t('hintModes.disabled'),
    },
  } as const

  const { icon: Icon, variant, label } = modeConfig[hintMode] ?? modeConfig.bar

  return (
    <Button
      id={ONBOARDING_IDS.shortcutsToggle}
      variant={variant}
      size="icon"
      onClick={toggleHintMode}
      aria-label={`Modo atajos: ${label}`}
      tooltip={`Atajos: ${label}`}
      shortcutKey="A"
      className={className}
    >
      <Icon />
    </Button>
  )
}

export { ShortcutsToggle }
