'use client'

import { ClipboardList, Maximize2, Minimize2 } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { PosCashShiftBar } from '@/features/cash-registers/components/pos/pos-cash-shift-bar'
import { Button } from '@/features/global/components/button/button'
import { ShortcutsHeaderBar } from '@/features/global/components/keyboard-shortcuts/shortcuts-header-bar'
import { PosContextSelector } from '@/features/sales/components/pos-context-selector'
import { PosMoreMenu } from '@/features/sales/components/pos-more-menu'
import { PosSystemStatus } from '@/features/sales/components/pos-system-status'
import type { PosContextBarProps } from '@/features/sales/types'

/**
 * PosContextBar
 *
 * The one row above the POS, the same in the normal view, in full screen and on a phone:
 * where it sells from (store and branch), the cash shift, then the device's state, last sales,
 * full screen and the "more" menu. It is a size container (`@container/pos-bar`): its pieces
 * shorten by the bar's own width, not the window's, so it behaves the same inside the blueprint
 * frame, in full screen and on a phone:
 * - wide (`@6xl`, 1152px): every label;
 * - medium (`@2xl`, 672px): the branch under the store, icon buttons without words;
 * - narrow: the store's logo, the shift and the icons that matter; last sales and full screen
 *   stay in the "more" menu, which always lists everything.
 * The sale number is not here: it is on the cart card.
 */
export function PosContextBar({ isFullscreen, onToggleFullscreen, onOpenLastOrders }: PosContextBarProps) {
  const t = useTranslations('store.sales.pos')

  return (
    <div
      role="group"
      aria-label={t('contextBar.label')}
      className="@container/pos-bar flex shrink-0 items-center gap-2 border-b border-border px-3 py-2"
    >
      <PosContextSelector />
      <PosCashShiftBar />

      {/* Full screen hides the top nav with its shortcut hints: they come here, only when the bar has room */}
      <div className="flex min-w-0 flex-1 justify-end">
        {isFullscreen && (
          <div className="hidden min-w-0 overflow-hidden @7xl/pos-bar:flex">
            <ShortcutsHeaderBar />
          </div>
        )}
      </div>

      <PosSystemStatus />
      <Button
        variant="ghost"
        onClick={onOpenLastOrders}
        tooltip={t('lastOrdersDrawer.openButton')}
        aria-label={t('lastOrdersDrawer.openButton')}
        shortcutKey="L"
        className="hidden @2xl/pos-bar:inline-flex"
      >
        <ClipboardList />
        <span className="hidden @6xl/pos-bar:inline">{t('lastOrdersDrawer.openButton')}</span>
      </Button>
      <Button
        variant="ghost"
        size="icon"
        onClick={onToggleFullscreen}
        tooltip={isFullscreen ? t('exitFullscreen') : t('enterFullscreen')}
        aria-label={isFullscreen ? t('exitFullscreen') : t('enterFullscreen')}
        shortcutKey="F"
        className="hidden @2xl/pos-bar:inline-flex"
      >
        {isFullscreen ? <Minimize2 /> : <Maximize2 />}
      </Button>
      <PosMoreMenu
        isFullscreen={isFullscreen}
        onToggleFullscreen={onToggleFullscreen}
        onOpenLastOrders={onOpenLastOrders}
      />
    </div>
  )
}
