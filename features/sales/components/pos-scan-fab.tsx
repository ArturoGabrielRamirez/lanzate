'use client'

import { ScanLine } from 'lucide-react'
import { useState } from 'react'

import { BarcodeScannerDialog } from '@/features/global/components/media/camera/barcode-scanner-dialog'

interface PosScanFabProps {
  onScan: (code: string) => void
}

export function PosScanFab({ onScan }: PosScanFabProps) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        aria-label="Escanear código de barras"
        className="w-14 h-14 md:w-12 md:h-12 rounded-full bg-primary text-white flex items-center justify-center shadow-lg active:scale-95 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
      >
        <ScanLine className="w-6 h-6 md:w-5 md:h-5" />
      </button>

      <BarcodeScannerDialog
        open={open}
        onOpenChange={setOpen}
        onScan={onScan}
        continuous
        title="Escanear productos"
      />
    </>
  )
}
