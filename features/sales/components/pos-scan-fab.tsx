'use client'

import { ScanLine } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'

import { Button } from '@/features/global/components/button/button'
import { BarcodeScannerDialog } from '@/features/global/components/media/camera/barcode-scanner-dialog'
import type { PosScanFabProps } from '@/features/sales/types'

export function PosScanFab({ onScan }: PosScanFabProps) {
  const t = useTranslations('sales.pos')
  const [open, setOpen] = useState(false)

  return (
    <div className='absolute bottom-4 right-0'>
      <Button
        onClick={() => setOpen(true)}
        aria-label={t('scanBarcode')}
        rounded
        className='size-18'
        canGlow
        tooltip='Scan bardoce'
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
