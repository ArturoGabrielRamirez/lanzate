"use client"

import { CheckCircle2, RefreshCw, Timer } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useCallback, useEffect, useRef, useState } from 'react'

import { Button } from '@/features/global/components/button/button'
import { Text } from '@/features/global/components/typography/text/text'
import { checkPosMpPaymentAction } from '@/features/marketplace/actions/check-pos-mp-payment.action'
import { expirePosMpQrAction } from '@/features/marketplace/actions/expire-pos-mp-qr.action'
import { generatePosMpQrAction } from '@/features/marketplace/actions/generate-pos-mp-qr.action'
import {
  MP_QR_DEBOUNCE_MS,
  MP_QR_MAX_CONSECUTIVE_ERRORS,
  MP_QR_POLL_INTERVAL_MS,
  MP_QR_POLL_TIMEOUT_MS,
} from '@/features/marketplace/constants/pos-qr.constants'
import type { MpDynamicQrBlockProps, QrState } from '@/features/marketplace/types/components'

export function MpDynamicQrBlock({ storeId, amount, onClearCart, onQrPaid, offlineNotice }: MpDynamicQrBlockProps) {
  const t = useTranslations('store.sales.pos.payment.mpQr')
  const [state, setState] = useState<QrState>({ status: 'idle' })
  const [notConnected, setNotConnected] = useState(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const pollStartTimeRef = useRef<number | null>(null)
  const consecutiveErrorCountRef = useRef(0)
  const generateRef = useRef<((amt: number) => Promise<void>) | null>(null)
  // Preference currently payable — expired the instant it stops being the one
  // in use (a new QR replaces it, or the checkout closes unpaid), so money
  // paid to it afterwards never arrives with no sale waiting for it (point C).
  const activePreferenceIdRef = useRef<string | null>(null)

  const stopPolling = useCallback(() => {
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current)
      pollIntervalRef.current = null
    }
    pollStartTimeRef.current = null
    consecutiveErrorCountRef.current = 0
  }, [])

  const onQrPaidRef = useRef(onQrPaid)
  onQrPaidRef.current = onQrPaid

  const startPolling = useCallback(
    (prefId: string, extRef: string) => {
      stopPolling()
      pollStartTimeRef.current = Date.now()

      pollIntervalRef.current = setInterval(async () => {
        if (
          pollStartTimeRef.current !== null &&
          Date.now() - pollStartTimeRef.current >= MP_QR_POLL_TIMEOUT_MS
        ) {
          stopPolling()
          setState({ status: 'expired' })
          return
        }

        try {
          const result = await checkPosMpPaymentAction(storeId, prefId, extRef)
          if (result.hasError) {
            consecutiveErrorCountRef.current += 1
            if (consecutiveErrorCountRef.current >= MP_QR_MAX_CONSECUTIVE_ERRORS) {
              stopPolling()
              setState({ status: 'error' })
            }
            return
          }
          consecutiveErrorCountRef.current = 0
          if (result.payload?.status === 'paid') {
            stopPolling()
            activePreferenceIdRef.current = null
            setState({ status: 'paid', amount: result.payload.paidAmount })
            onQrPaidRef.current?.(result.payload.mpPaymentId, prefId)
          }
        } catch {
          consecutiveErrorCountRef.current += 1
          if (consecutiveErrorCountRef.current >= MP_QR_MAX_CONSECUTIVE_ERRORS) {
            stopPolling()
            setState({ status: 'error' })
          }
        }
      }, MP_QR_POLL_INTERVAL_MS)
    },
    [storeId, onClearCart, stopPolling],
  )

  const generate = useCallback(
    async (amt: number) => {
      stopPolling()
      setState({ status: 'loading' })

      // A new QR replaces whichever one was active — expire it right away
      // instead of leaving it payable until its natural TTL (fire-and-forget:
      // the sale itself is always re-verified server-side regardless).
      if (activePreferenceIdRef.current) {
        expirePosMpQrAction(storeId, activePreferenceIdRef.current).catch(() => {})
        activePreferenceIdRef.current = null
      }

      try {
        const result = await generatePosMpQrAction(storeId, amt)
        if (result.hasError) {
          setState({ status: 'error' })
          return
        }
        if (result.payload === null) {
          setNotConnected(true)
          return
        }
        activePreferenceIdRef.current = result.payload.preferenceId
        setState({
          status: 'success',
          qrDataUrl: result.payload.qrDataUrl,
          preferenceId: result.payload.preferenceId,
          externalReference: result.payload.externalReference,
        })
        startPolling(result.payload.preferenceId, result.payload.externalReference)
      } catch {
        setState({ status: 'error' })
      }
    },
    [storeId, stopPolling, startPolling],
  )

  // Keep generateRef current so the effect below can always call the latest
  // version without listing `generate` as a dependency — if `generate` were
  // in the dep array, any recreation of `onClearCart` in the parent (inline
  // arrow) would trigger a new QR generation and flash the loading state.
  generateRef.current = generate

  useEffect(() => {
    if (amount <= 0) return
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => generateRef.current?.(amount), MP_QR_DEBOUNCE_MS)
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
     
  }, [amount])

  useEffect(() => {
    return () => {
      stopPolling()
      // Checkout closed (row removed, method switched, dialog dismissed)
      // without paying — expire whatever QR was still active (point C).
      if (activePreferenceIdRef.current) {
        expirePosMpQrAction(storeId, activePreferenceIdRef.current).catch(() => {})
        activePreferenceIdRef.current = null
      }
    }
  }, [stopPolling, storeId])

  if (notConnected) return null
  if (state.status === 'idle') return null

  return (
    <div className="flex flex-col items-center gap-2 rounded-[4px] border border-border/60 bg-background p-3">
      {state.status === 'loading' && (
        <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
          <RefreshCw size={14} className="animate-spin" />
          <span>{t('loading')}</span>
        </div>
      )}

      {state.status === 'success' && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={state.qrDataUrl}
            alt={t('scanHint')}
            width={200}
            height={200}
            className="rounded-xs"
          />
          <Text size="caption">{t('scanHint')}</Text>
          <Button
            type="button"
            variant="outline"
            size="sm"
            startIcon={<RefreshCw size={12} />}
            onClick={() => generate(amount)}
          >
            {t('refresh')}
          </Button>
        </>
      )}

      {state.status === 'paid' && (
        <div className="flex flex-col items-center gap-3 py-4">
          <CheckCircle2 size={40} className="text-green-500" />
          <Text size="xs" tone="success" weight="medium">{t('paid')}</Text>
          <Text size="caption">
            {t('paidAmount', { amount: state.amount })}
          </Text>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClearCart}
          >
            {t('clearCart')}
          </Button>
        </div>
      )}

      {state.status === 'expired' && (
        <div className="flex flex-col items-center gap-2 py-4">
          <Timer size={28} className="text-muted-foreground" />
          <Text size="caption">{t('expired')}</Text>
          <Button
            type="button"
            variant="outline"
            size="sm"
            startIcon={<RefreshCw size={12} />}
            onClick={() => generate(amount)}
          >
            {t('refresh')}
          </Button>
        </div>
      )}

      {state.status === 'error' && (
        <div className="flex flex-col items-center gap-2 py-4">
          {offlineNotice ? (
            <Text size="caption" tone="info" align="center" role="status">{offlineNotice}</Text>
          ) : (
            <Text size="caption" tone="destructive">{t('error')}</Text>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            startIcon={<RefreshCw size={12} />}
            onClick={() => generate(amount)}
          >
            {t('refresh')}
          </Button>
        </div>
      )}
    </div>
  )
}
