'use client'

import { ScanLine } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'

import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog'
import { DialogFormFooter } from '@/features/global/components/dialog/dialog-form-footer'
import type { BarcodeManualEntryDialogProps } from '@/features/global/types/media.types'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from '@/features/shadcn/components/ui/input-group'

/**
 * BarcodeManualEntryDialog — fallback for when scanning isn't an option.
 *
 * A minimal dialog with just a text input for typing in a barcode by hand.
 * Pairs with BarcodeScannerDialog's "write manually" link.
 */
export function BarcodeManualEntryDialog({
  open,
  onOpenChange,
  onSubmit,
  title,
  nested = false,
}: BarcodeManualEntryDialogProps) {
  const t = useTranslations('media.barcodeScanner.manualEntry');
  const [code, setCode] = useState('');

  const handleSubmit = () => {
    const trimmed = code.trim();
    if (!trimmed) return;
    onSubmit(trimmed);
    setCode('');
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setCode('');
        onOpenChange(next);
      }}
      responsive="drawer-mobile"
      nested={nested}
    >
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>{title ?? t('title')}</DialogTitle>
          <DialogDescription>{t('description')}</DialogDescription>
        </DialogHeader>
        <DialogBody>

          <InputGroup>
            <InputGroupAddon>
              <ScanLine />
            </InputGroupAddon>
            <InputGroupInput
              value={code}
              onChange={(e) => setCode(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSubmit();
                }
              }}
              placeholder={t('placeholder')}
              autoFocus
            />
          </InputGroup>

          <DialogFormFooter
            submit="confirm"
            submitLabel={t('submit')}
            onSubmit={handleSubmit}
            submitDisabled={!code.trim()}
          />
        </DialogBody>
      </DialogContent>
    </Dialog>
  )
}
