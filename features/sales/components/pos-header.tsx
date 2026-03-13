'use client'

import { Maximize2, Minimize2 } from 'lucide-react'

import { Button } from '@/features/global/components/button/button'
import { PosHeaderIndicators } from '@/features/sales/components/pos-header-indicators'
import { PosStoreSelector } from '@/features/sales/components/pos-store-selector'
import type { MockStore } from '@/features/sales/types/pos.types'

interface PosHeaderProps {
  saleNumber: number
  selectedStore: MockStore
  onStoreChange: (store: MockStore) => void
  isFullscreen: boolean
  onToggleFullscreen: () => void
}

export function PosHeader({
  saleNumber,
  selectedStore,
  onStoreChange,
  isFullscreen,
  onToggleFullscreen,
}: PosHeaderProps) {
  return (
    <header className="flex items-center justify-between px-3 h-14 border-b border-zinc-800 bg-zinc-950 shrink-0">
      {/* Left: Store selector + sale number */}
      <div className="flex items-center gap-2 min-w-0">
        <PosStoreSelector
          selectedStore={selectedStore}
          onStoreChange={onStoreChange}
        />
        <span className="hidden sm:block text-xs font-mono text-zinc-600 tabular-nums">
          #{String(saleNumber).padStart(4, '0')}
        </span>
      </div>

      {/* Right: Indicators + divider + fullscreen */}
      <div className="flex items-center gap-3 shrink-0">
        <PosHeaderIndicators />
        <div className="w-px h-4 bg-zinc-800" aria-hidden />
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={onToggleFullscreen}
          tooltip={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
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
