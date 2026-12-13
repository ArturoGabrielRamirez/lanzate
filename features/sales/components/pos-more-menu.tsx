'use client'

import { ClipboardList, EllipsisVertical, Keyboard, Maximize2, Minimize2 } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Button } from '@/features/global/components/button/button'
import { useKeyboardShortcutsStore } from '@/features/global/stores/keyboard-shortcuts-store'
import type { PosMoreMenuProps } from '@/features/sales/types'
import {
  DropDrawer,
  DropDrawerContent,
  DropDrawerItem,
  DropDrawerTrigger,
} from '@/features/shadcn/components/ui/dropdrawer'

/**
 * PosMoreMenu
 *
 * The last button of the POS context bar: everything the bar has, in one list, so what does not
 * fit in a narrow bar (last sales, full screen) is still one click away, plus the shortcut hint
 * mode (the top nav that holds its toggle is hidden in full screen and on the POS phone screen).
 */
export function PosMoreMenu({ isFullscreen, onToggleFullscreen, onOpenLastOrders }: PosMoreMenuProps) {
  const t = useTranslations('store.sales.pos')
  const tShortcuts = useTranslations('shortcuts')
  const { hintMode, toggleHintMode } = useKeyboardShortcutsStore()

  return (
    <DropDrawer>
      <DropDrawerTrigger asChild>
        <Button variant="outline" size="icon" aria-label={t('contextBar.more.trigger')}>
          <EllipsisVertical />
        </Button>
      </DropDrawerTrigger>
      <DropDrawerContent title={t('contextBar.more.title')} align="end">
        <DropDrawerItem onSelect={onOpenLastOrders}>
          <ClipboardList />
          {t('lastOrdersDrawer.openButton')}
        </DropDrawerItem>
        <DropDrawerItem onSelect={onToggleFullscreen}>
          {isFullscreen ? <Minimize2 /> : <Maximize2 />}
          {isFullscreen ? t('exitFullscreen') : t('enterFullscreen')}
        </DropDrawerItem>
        <DropDrawerItem
          onSelect={(event) => {
            // Cycling the mode keeps the menu open, so the next mode can be read before leaving
            event.preventDefault()
            toggleHintMode()
          }}
        >
          <Keyboard />
          {t('contextBar.more.shortcuts', { mode: tShortcuts(`hintModes.${hintMode}`) })}
        </DropDrawerItem>
      </DropDrawerContent>
    </DropDrawer>
  )
}
