'use client'

import { Download } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { toast } from 'sonner'

import { Button } from '@/features/global/components/button/button'
import { GLOBAL_ERROR_MESSAGES } from '@/features/global/constants/messages'
import type { ExportCsvButtonProps } from '@/features/global/types/export-csv-button.types'
import { downloadCsvBlob } from '@/features/global/utils/download-csv-blob'

/**
 * ExportCsvButton (the one "export" control of the list toolbars)
 *
 * Runs `onExport`, downloads the CSV it returns, or shows the error it returns as a toast.
 */
export function ExportCsvButton({ label, onExport }: ExportCsvButtonProps) {
  const t = useTranslations()
  const [isLoading, setIsLoading] = useState(false)

  async function handleClick() {
    setIsLoading(true)
    try {
      const result = await onExport()
      if ('error' in result) {
        toast.error(result.error)
        return
      }
      downloadCsvBlob(result.filename, result.csv)
    } catch {
      toast.error(t(GLOBAL_ERROR_MESSAGES.UNEXPECTED))
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Button type="button" variant="outline" size="field" hideTextOnMobile startIcon={<Download className="size-4" />} isLoading={isLoading} onClick={handleClick}>
      {label}
    </Button>
  )
}
