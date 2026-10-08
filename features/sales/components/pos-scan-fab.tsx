'use client'

import { ScanLine } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'

import { Button } from '@/features/global/components/button/button'
import { BarcodeScannerDialog } from '@/features/global/components/media/camera/barcode-scanner-dialog'
import type { PosScanFabProps } from '@/features/sales/types'

export function PosScanFab({ onScan, open: openProp, onOpenChange }: PosScanFabProps) {
  const t = useTranslations('store.sales.pos')
  const [internalOpen, setInternalOpen] = useState(false)
  const open = openProp ?? internalOpen
  const setOpen = onOpenChange ?? setInternalOpen

  return (
    <div className='sticky bottom-4 ml-auto w-fit z-10 lg:hidden'>
      <Button
        onClick={() => setOpen(true)}
        aria-label={t('scanBarcode')}
        rounded
        className='size-18'
        canGlow
        tooltip={t('scanBarcode')}
      >
        <ScanLine className="size-7" />
      </Button>

      <BarcodeScannerDialog
        open={open}
        onOpenChange={setOpen}
        onScan={onScan}
        continuous
        title={t('scanProducts')}
      />
    </div>
  )
}
