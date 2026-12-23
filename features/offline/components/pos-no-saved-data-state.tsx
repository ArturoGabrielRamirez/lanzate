'use client'

import { CloudOff } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { toast } from 'sonner'

import { Button } from '@/features/global/components/button/button'
import { EmptyState } from '@/features/global/components/empty-state/empty-state'

interface PosNoSavedDataStateProps {
  /** Asks the server again (the POS startup); answers `false` when the server did not respond. */
  onRetry: () => Promise<boolean>
}

/** The POS opened without a connection and nothing usable is saved on the device: "connect once". */
export function PosNoSavedDataState({ onRetry }: PosNoSavedDataStateProps) {
  const t = useTranslations('offline.pos')
  const [isRetrying, setIsRetrying] = useState(false)

  const handleRetry = async () => {
    setIsRetrying(true)
    try {
      if (!(await onRetry())) toast.error(t('retryFailed'))
    } catch {
      toast.error(t('retryFailed'))
    } finally {
      setIsRetrying(false)
    }
  }

  return (
    <EmptyState
      icon={<CloudOff className="h-4 w-4" />}
      title={t('noDataTitle')}
      description={t('noDataDescription')}
      action={
        <Button onClick={handleRetry} isLoading={isRetrying}>
          {t('retry')}
        </Button>
      }
    />
  )
}
