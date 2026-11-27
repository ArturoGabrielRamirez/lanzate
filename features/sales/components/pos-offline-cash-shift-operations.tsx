'use client'

import { format } from 'date-fns'
import { RefreshCw, Trash2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'

import type { OfflineCashShiftOperation } from '@/features/cash-registers/types/cash-registers.types'
import { Badge } from '@/features/global/components/badge/badge'
import { Button } from '@/features/global/components/button/button'
import { ConfirmDialog } from '@/features/global/components/dialog/confirm-dialog'
import { Text } from '@/features/global/components/typography/text/text'
import { formatCurrency } from '@/features/global/utils/format-currency'
import { translateMessageKey } from '@/features/global/utils/translate-message-key'
import { CASH_SHIFT_CLOSE_SUPERSEDED_ERROR } from '@/features/sales/constants/offline-queue'
import type { PosOfflineCashShiftOperationsProps } from '@/features/sales/types/components'
import type { PendingCashShiftOperation } from '@/features/sales/types/offline-queue.types'

/**
 * POS Offline Cash Shift Operations
 *
 * Cash registers stage 19 (spec §4.16): the shift operations still on this
 * device, in the queue panel above the sales — opening, close, income or
 * expense, with their time, status and, when the server rejected one, its
 * reason. "Reintentar ahora" for any; "Quitar" only for one in review
 * (nothing of it was recorded on the server). Renders nothing without any.
 * A close that found its shift already closed by someone else (review 2,
 * finding 4) says so with the count and withdrawal that were not recorded,
 * and only offers "Quitar" (a retry would get the same answer).
 */
export function PosOfflineCashShiftOperations({ queue }: PosOfflineCashShiftOperationsProps) {
  const t = useTranslations('store.sales.offline')
  const tOps = useTranslations('store.sales.offline.cashShiftOperations')
  const tGlobal = useTranslations()
  const [toRemove, setToRemove] = useState<PendingCashShiftOperation | null>(null)
  const operations = queue.cashShiftOperations ?? []
  if (operations.length === 0) return null

  const errorText = (entry: PendingCashShiftOperation, error: string): string => {
    if (error === CASH_SHIFT_CLOSE_SUPERSEDED_ERROR && entry.operation.kind === 'close') {
      return tOps('closeSuperseded', {
        counted: formatCurrency(entry.operation.countedCash),
        withdrawal: formatCurrency(entry.operation.withdrawal),
      })
    }
    return translateMessageKey(error, tGlobal, tOps('errorUnknown'))
  }

  const describe = (operation: OfflineCashShiftOperation): string => {
    if (operation.kind === 'open') return tOps('open', { register: operation.registerName, branch: operation.branchName })
    if (operation.kind === 'close') return tOps('close', { amount: formatCurrency(operation.countedCash) })
    return tOps(operation.type === 'INCOME' ? 'income' : 'expense', { amount: formatCurrency(operation.amount) })
  }

  return (
    <div className="flex flex-col py-2 border-b border-border/40">
      <span className="text-xs font-semibold text-muted-foreground py-1">{tOps('title')}</span>
      {operations.map((entry) => {
        const status = entry.metadata.status
        const superseded = entry.metadata.error === CASH_SHIFT_CLOSE_SUPERSEDED_ERROR
        return (
          <div key={entry.id} className="flex flex-col gap-1.5 py-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-muted-foreground font-mono">
                {format(new Date(entry.metadata.timestamp), 'dd/MM HH:mm')}
              </span>
              <Badge size="sm" variant={status === 'requires_review' ? 'danger' : status === 'syncing' ? 'info' : 'warning'}>
                {t(`status.${status}`)}
              </Badge>
            </div>
            <span className="text-xs">{describe(entry.operation)}</span>

            {status === 'requires_review' && entry.metadata.error && (
              <Text as="span" size="2xs" tone="destructive">
                {errorText(entry, entry.metadata.error)}
              </Text>
            )}

            {status !== 'syncing' && (
              <div className="flex items-center gap-2 pt-1">
                {!superseded && (
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    startIcon={<RefreshCw size={12} />}
                    onClick={() => void queue.retryCashShiftOperationNow?.(entry.id)}
                  >
                    {t('retryNow')}
                  </Button>
                )}
                {status === 'requires_review' && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    startIcon={<Trash2 size={12} />}
                    onClick={() => setToRemove(entry)}
                    className="text-destructive!"
                  >
                    {tOps('remove')}
                  </Button>
                )}
              </div>
            )}
          </div>
        )
      })}

      <ConfirmDialog
        open={toRemove !== null}
        onOpenChange={(v) => { if (!v) setToRemove(null) }}
        title={tOps('removeTitle')}
        description={toRemove ? tOps('removeDescription', { operation: describe(toRemove.operation) }) : undefined}
        confirmLabel={tOps('removeConfirm')}
        variant="destructive"
        onConfirm={() => {
          if (toRemove) void queue.removeCashShiftOperation?.(toRemove.id)
          setToRemove(null)
        }}
      />
    </div>
  )
}
