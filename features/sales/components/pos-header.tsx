'use client'

import { ClipboardList, Maximize2, Minimize2 } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { PosCashShiftBar } from '@/features/cash-registers/components/pos/pos-cash-shift-bar'
import { Button } from '@/features/global/components/button/button'
import { ShortcutsToggle } from '@/features/global/components/keyboard-shortcuts'
import { ShortcutsHeaderBar } from '@/features/global/components/keyboard-shortcuts/shortcuts-header-bar'
import { PosBranchSelector } from '@/features/sales/components/pos-branch-selector'
import { PosHeaderIndicators } from '@/features/sales/components/pos-header-indicators'
import { PosSaleNumber } from '@/features/sales/components/pos-sale-number'
import { PosStoreSelector } from '@/features/sales/components/pos-store-selector'
import type { PosHeaderProps } from '@/features/sales/types'

export function PosHeader({ isFullscreen, onToggleFullscreen, onOpenLastOrders }: PosHeaderProps) {
  const t = useTranslations('store.sales.pos')
  return (
    <header className="flex items-center justify-between shrink-0">
      <div className="flex items-center gap-2 min-w-0">
        <PosStoreSelector />
        <PosBranchSelector />
        <PosSaleNumber />
        <PosCashShiftBar />
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <PosHeaderIndicators />
        {onOpenLastOrders && (
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onOpenLastOrders}
            tooltip={t('lastOrdersDrawer.openButton')}
            className="text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800"
            shortcutKey="L"
          >
            <ClipboardList className="w-4 h-4" />
          </Button>
        )}
        <div className="w-px h-4 bg-zinc-800" aria-hidden />
        {/* ShortcutsToggle + bar are in the top nav on normal view; fullscreen hides it so we replicate both here */}
        {isFullscreen && (
          <>
            <div className="flex items-center gap-2 min-w-0 overflow-hidden shrink">
              <ShortcutsHeaderBar />
              <span className="h-4 w-px bg-zinc-800 shrink-0" />
            </div>
            <ShortcutsToggle />
          </>
        )}
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={onToggleFullscreen}
          tooltip={isFullscreen ? t('exitFullscreen') : t('enterFullscreen')}
          className="text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800"
          shortcutKey="F"
        >
          {isFullscreen
            ? <Minimize2 className="w-4 h-4" />
            : <Maximize2 className="w-4 h-4" />
          }
        </Button>
      </div>
    </header>
  )
}
