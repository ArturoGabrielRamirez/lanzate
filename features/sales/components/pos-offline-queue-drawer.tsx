'use client'

import { X } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Button } from '@/features/global/components/button/button'
import {
  SheetDrawer,
  SheetDrawerContent,
  SheetDrawerDescription,
  SheetDrawerHeader,
  SheetDrawerTitle,
} from '@/features/global/components/sheet-drawer/sheet-drawer'
import { useIsMobile } from '@/features/global/hooks/use-mobile'
import { PosOfflineQueueList } from '@/features/sales/components/pos-offline-queue-list'
import type { PosOfflineQueueDrawerProps } from '@/features/sales/types/components'

/**
 * POS Offline Queue Drawer
 *
 * Sheet of the POS with the sales charged without connection that are still on this device (the list itself is
 * `PosOfflineQueueList`, shared with the global status panel).
 */
export function PosOfflineQueueDrawer({ queue, storeId, open, onClose }: PosOfflineQueueDrawerProps) {
  const t = useTranslations('store.sales.offline')
  const isMobile = useIsMobile()

  return (
    <SheetDrawer open={open} onOpenChange={(v) => { if (!v) onClose() }}>
      <SheetDrawerContent side="right" hideCloseButton className={isMobile ? undefined : 'w-96 p-0 flex flex-col'}>
        {/* Phone: the standard sheet header, with the close button at its edge. Desktop: the panel's own
            bar below, and this header only for screen readers */}
        <SheetDrawerHeader className={isMobile ? undefined : 'sr-only'}>
          <SheetDrawerTitle>{t('title')}</SheetDrawerTitle>
          <SheetDrawerDescription>{t('description')}</SheetDrawerDescription>
          {isMobile && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={onClose}
              tooltip={t('close')}
              aria-label={t('close')}
              className="absolute right-3 top-3"
            >
              <X size={14} />
            </Button>
          )}
        </SheetDrawerHeader>
        <div className={isMobile ? 'flex flex-col max-h-[80dvh]' : 'flex flex-col flex-1 min-h-0'}>
          {!isMobile && (
            <div className="flex items-center justify-between px-4 py-3 border-b border-border/40">
              <span className="text-sm font-semibold">{t('title')}</span>
              <Button type="button" variant="ghost" size="icon-sm" onClick={onClose} tooltip={t('close')} aria-label={t('close')}>
                <X size={14} />
              </Button>
            </div>
          )}

          <div className="flex-1 overflow-y-auto px-4 py-2">
            <PosOfflineQueueList queue={queue} storeId={storeId} />
          </div>
        </div>
      </SheetDrawerContent>
    </SheetDrawer>
  )
}
