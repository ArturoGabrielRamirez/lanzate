'use client'

import { ScanLine } from 'lucide-react'
import { useTranslations } from 'next-intl'

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog'
import { BarcodeScannerView } from '@/features/global/components/media/camera/barcode-scanner-view'
import type { BarcodeScannerDialogProps } from '@/features/global/types/media.types'

/**
 * BarcodeScannerDialog — barcode scanner inside a responsive dialog.
 *
 * On mobile: slides up as a bottom drawer (responsive="drawer-mobile").
 * On desktop: centered modal.
 *
 * Modes:
 * - `continuous={false}` (default): auto-closes after the first successful scan.
 *   Ideal for form fields (barcode input in product creation).
 *
 * - `continuous={true}`: stays open, keeps scanning. Badge shows last detected code.
 *   Ideal for POS where you scan multiple products one after another.
 *
 * Usage (form mode):
 *   <BarcodeScannerDialog
 *     open={open}
 *     onOpenChange={setOpen}
 *     onScan={(code) => setValue('barcode', code)}
 *   />
 *
 * Usage (POS mode):
 *   <BarcodeScannerDialog
 *     open={open}
 *     onOpenChange={setOpen}
 *     onScan={handleAddProductToOrder}
 *     continuous
 *     title="Escanear productos"
 *   />
 */
export function BarcodeScannerDialog({
  open,
  onOpenChange,
  onScan,
  continuous = false,
  title,
}: BarcodeScannerDialogProps) {
  const t = useTranslations('media.barcodeScanner');
  const resolvedTitle = title ?? t('dialogTitle');
  return (
    <Dialog open={open} onOpenChange={onOpenChange} responsive="drawer-mobile">
      <DialogContent size="md" className="p-0 overflow-hidden">
        <DialogHeader className="px-6 pt-6 pb-0">
          <DialogTitle className="flex items-center gap-2">
            <ScanLine className="h-5 w-5" />
            {resolvedTitle}
          </DialogTitle>
        </DialogHeader>

        <div className="p-6">
          {/* Unmount BarcodeScannerView when dialog closes to stop the stream */}
          {open && (
            <BarcodeScannerView
              onScan={onScan}
              onClose={() => onOpenChange(false)}
              onError={() => onOpenChange(false)}
              continuous={continuous}
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
