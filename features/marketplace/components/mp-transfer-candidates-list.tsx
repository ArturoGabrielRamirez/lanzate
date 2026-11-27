'use client'

import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'

import { Button } from '@/features/global/components/button/button'
import { Text } from '@/features/global/components/typography/text/text'
import { formatCurrency } from '@/features/global/utils/format-currency'
import { getPosMpTransferCandidatesAction } from '@/features/marketplace/actions/get-pos-mp-transfer-candidates.action'
import type { MpTransferCandidatesListProps } from '@/features/marketplace/types/components'

const POLL_INTERVAL_MS = 5000

/**
 * "Transferencias recibidas" (decision Q1): while the alias/transfer tab is
 * open, polls approved MP payments with no external_reference that aren't
 * captured on another sale yet — so the cashier can pick the one the
 * customer just sent instead of confirming blind. Picking a row hands its
 * amount + mpPaymentId up; the server still verifies it like a QR before the
 * sale is created (verifyPosMpPaymentsService). Finding nothing here is not
 * an error — the cashier can still confirm "sin verificar" (decision Q1.a).
 */
export function MpTransferCandidatesList({ storeId, onSelect }: MpTransferCandidatesListProps) {
  const t = useTranslations('store.sales.pos.payment.mpQr')
  const sinceRef = useRef(new Date().toISOString())
  const [candidates, setCandidates] = useState<Awaited<ReturnType<typeof fetchCandidates>>>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false

    async function poll() {
      const result = await fetchCandidates(storeId, sinceRef.current)
      if (!cancelled) {
        setCandidates(result)
        setLoading(false)
      }
    }

    poll()
    const interval = setInterval(poll, POLL_INTERVAL_MS)
    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [storeId])

  if (loading) {
    return <Text size="caption">{t('transfersLoading')}</Text>
  }

  return (
    <div className="flex flex-col gap-1.5">
      <Text size="caption" weight="medium">{t('transfersTitle')}</Text>
      {candidates.length === 0 ? (
        <Text size="caption">{t('transfersEmpty')}</Text>
      ) : (
        <div className="flex flex-col gap-1">
          {candidates.map((candidate) => (
            <Button
              key={candidate.mpPaymentId}
              type="button"
              variant="row"
              size="row"
              onClick={() => onSelect(candidate)}
            >
              <span className="flex w-full items-center justify-between gap-2">
                <span className="flex flex-col">
                  <Text as="span" size="inherit" mono tone="inherit" weight="semibold">{formatCurrency(candidate.amount)}</Text>
                  <span className="text-muted-foreground">{candidate.payerEmail ?? t('transfersUnknownPayer')}</span>
                </span>
                <span className="text-muted-foreground">
                  {new Date(candidate.dateApproved).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })}
                </span>
              </span>
            </Button>
          ))}
        </div>
      )}
    </div>
  )
}

async function fetchCandidates(storeId: string, sinceISO: string) {
  const result = await getPosMpTransferCandidatesAction(storeId, sinceISO)
  return result.hasError || !result.payload ? [] : result.payload
}
