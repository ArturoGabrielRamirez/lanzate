'use client'

import { Maximize2, Minimize2 } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Button } from '@/features/global/components/button/button'
import { PosBranchSelector } from '@/features/sales/components/pos-branch-selector'
import { PosHeaderIndicators } from '@/features/sales/components/pos-header-indicators'
import { PosSaleNumber } from '@/features/sales/components/pos-sale-number'
import { PosStoreSelector } from '@/features/sales/components/pos-store-selector'
import type { PosHeaderProps } from '@/features/sales/types'

export function PosHeader({ isFullscreen, onToggleFullscreen }: PosHeaderProps) {
  const t = useTranslations('store.sales.pos')
  return (
    <header className="flex items-center justify-between shrink-0">
      {/* Left: Store selector + sale number */}
      <div className="flex items-center gap-2 min-w-0">
        <PosStoreSelector />
        <PosBranchSelector />
        <PosSaleNumber />
      </div>

      {/* Right: Indicators + divider + fullscreen */}
      <div className="flex items-center gap-3 shrink-0">
        <PosHeaderIndicators />
        <div className="w-px h-4 bg-zinc-800" aria-hidden />
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={onToggleFullscreen}
          tooltip={isFullscreen ? t('exitFullscreen') : t('enterFullscreen')}
          className="text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800"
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
