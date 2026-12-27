'use client'

import { ScanLine } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'

import { BarcodeScannerDialog } from '@/features/global/components/media/camera/barcode-scanner-dialog'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/features/global/components/tooltip/tooltip'
import { Text } from '@/features/global/components/typography/text/text'
import type { BarcodeScannerButtonProps } from '@/features/global/types/media.types'
import {
  InputGroupButton,
} from '@/features/shadcn/components/ui/input-group'

/**
 * BarcodeScannerButton — self-contained trigger for barcode scanning.
 *
 * Renders as a ghost icon button matching `InputGroupButton size="icon-xs"`,
 * so it fits naturally as the `endIcon` prop of `InputField`.
 *
 * Manages its own dialog open/close state internally.
 *
 * Usage as InputField endIcon:
 *   <InputField
 *     name="barcode"
 *     label="Código de barras"
 *     endIcon={
 *       <BarcodeScannerButton
 *         onScan={(code) => setValue('barcode', code)}
 *       />
 *     }
 *   />
 */
export function BarcodeScannerButton({
  onScan,
  disabled = false,
  tooltip,
}: BarcodeScannerButtonProps) {
  const t = useTranslations('media.barcodeScanner');
  const resolvedTooltip = tooltip ?? t('tooltip');
  const [open, setOpen] = useState(false)

  const handleScan = (code: string) => {
    onScan(code)
    setOpen(false)
  }

  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <InputGroupButton
            size="icon-xs"
            variant="ghost"
            aria-label={resolvedTooltip}
            disabled={disabled}
            onClick={() => setOpen(true)}
          >
            <ScanLine />
          </InputGroupButton>
        </TooltipTrigger>
        <TooltipContent>
          <Text size="inherit" tone="inherit">{resolvedTooltip}</Text>
        </TooltipContent>
      </Tooltip>

      <BarcodeScannerDialog
        open={open}
        onOpenChange={setOpen}
        onScan={handleScan}
        continuous={false}
        title={resolvedTooltip}
      />
    </>
  )
}
