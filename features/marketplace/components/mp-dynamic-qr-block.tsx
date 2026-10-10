"use client"

import { RefreshCw } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useCallback, useEffect, useRef, useState } from 'react'

import { Button } from '@/features/global/components/button/button'
import { generatePosMpQrAction } from '@/features/marketplace/actions/generate-pos-mp-qr.action'

interface MpDynamicQrBlockProps {
  storeId: string
  amount: number
}

type QrState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; qrDataUrl: string }
  | { status: 'error' }

const DEBOUNCE_MS = 700

export function MpDynamicQrBlock({ storeId, amount }: MpDynamicQrBlockProps) {
  const t = useTranslations('store.sales.pos.payment.mpQr')
  const [state, setState] = useState<QrState>({ status: 'idle' })
  // null means "not connected" — render nothing
  const [notConnected, setNotConnected] = useState(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const generate = useCallback(
    async (amt: number) => {
      setState({ status: 'loading' })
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
        setState({ status: 'success', qrDataUrl: result.payload.qrDataUrl })
      } catch {
        setState({ status: 'error' })
      }
    },
    [storeId],
  )

  useEffect(() => {
    if (amount <= 0) return
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => generate(amount), DEBOUNCE_MS)
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [amount, generate])

  if (notConnected) return null
  if (state.status === 'idle') return null

  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-border/60 bg-background p-3">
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
            className="rounded-lg"
          />
          <p className="text-xs text-muted-foreground">{t('scanHint')}</p>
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
      {state.status === 'error' && (
        <div className="flex flex-col items-center gap-2 py-4">
          <p className="text-xs text-destructive">{t('error')}</p>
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
