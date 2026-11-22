'use client'

import { ScanLine } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { ActionButton } from '@/features/global/components/button/action-button'
import { Button } from '@/features/global/components/button/button'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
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
  onManualEntry,
  onGoBack,
  nested = false,
}: BarcodeScannerDialogProps) {
  const t = useTranslations('media.barcodeScanner');
  const resolvedTitle = title ?? t('dialogTitle');
  return (
    <Dialog open={open} onOpenChange={onOpenChange} responsive="drawer-mobile" nested={nested}>
      <DialogContent size="md" className="overflow-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ScanLine className="h-5 w-5" />
            {resolvedTitle}
          </DialogTitle>
        </DialogHeader>

        <DialogBody>
        <div className="flex flex-col gap-4">
          {/* Unmount BarcodeScannerView when dialog closes to stop the stream */}
          {open && (
            <BarcodeScannerView
              onScan={onScan}
              onClose={() => onOpenChange(false)}
              onError={() => onOpenChange(false)}
              continuous={continuous}
            />
          )}

          {onManualEntry && (
            <Button variant="link" className="self-center" onClick={onManualEntry}>
              {t('manualEntryLink')}
            </Button>
          )}
        </div>
        </DialogBody>

        {/* The scan happens in the view: the footer only goes back (closing is the X / swipe down) */}
        {onGoBack && (
          <DialogFooter layout="actions">
            <ActionButton action="back" label={t('goBack')} onClick={onGoBack} data-footer-align="start" />
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  )
}
