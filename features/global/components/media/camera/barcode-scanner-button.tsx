'use client'

import { ScanLine } from 'lucide-react'
import { useState } from 'react'

import { BarcodeScannerDialog } from '@/features/global/components/media/camera/barcode-scanner-dialog'
import {
  InputGroupButton,
} from '@/features/shadcn/components/ui/input-group'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/features/shadcn/components/ui/tooltip'

interface BarcodeScannerButtonProps {
  onScan: (code: string) => void
  disabled?: boolean
  tooltip?: string
}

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
  tooltip = 'Escanear código de barras',
}: BarcodeScannerButtonProps) {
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
            aria-label={tooltip}
            disabled={disabled}
            onClick={() => setOpen(true)}
          >
            <ScanLine />
          </InputGroupButton>
        </TooltipTrigger>
        <TooltipContent>
          <p>{tooltip}</p>
        </TooltipContent>
      </Tooltip>

      <BarcodeScannerDialog
        open={open}
        onOpenChange={setOpen}
        onScan={handleScan}
        continuous={false}
        title="Escanear código de barras"
      />
    </>
  )
}
