'use client'

import { CheckCircle2, Copy, ExternalLink, RefreshCw } from 'lucide-react'
import { SiMercadopago } from 'react-icons/si'
import { useTranslations } from 'next-intl'
import { useRouter } from '@/i18n/navigation'
import { useState } from 'react'

import { Button } from '@/features/global/components/button/button'
import { MP_PORTAL_ACTIVITIES_URL } from '@/features/marketplace/constants/mp-account-dashboard.constants'
import { processMpRefundAction } from '@/features/marketplace/actions/process-mp-refund.action'
import { getMpPaymentPayerAction } from '@/features/marketplace/actions/get-mp-payment-payer.action'
import { formatCurrency } from '@/features/global/utils/format-currency'
import { formatAbsoluteDate } from '@/features/global/utils/date-formatting'
import { cn } from '@/features/shadcn/utils/cn'

interface OrderMpRefundSectionProps {
  orderId: string
  mpPaymentId: string
  paidAmount: number
  currency: string
  canProcessRefunds: boolean
  existingRefundStatus: 'SUCCEEDED' | 'FAILED' | null
  existingRefundAt: string | null
}

export function OrderMpRefundSection({
  orderId,
  mpPaymentId,
  paidAmount,
  currency,
  canProcessRefunds,
  existingRefundStatus,
  existingRefundAt,
}: OrderMpRefundSectionProps) {
  const t = useTranslations('orders.detail.mpRefund')
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)
  const [localSucceeded, setLocalSucceeded] = useState(false)
  const [payerEmail, setPayerEmail] = useState<string | null>(null)
  const [loadingEmail, setLoadingEmail] = useState(false)
  const [copied, setCopied] = useState(false)

  const formattedAmount = formatCurrency(paidAmount, 'es-AR', currency)
  const succeeded = localSucceeded || existingRefundStatus === 'SUCCEEDED'
  const failed = error || existingRefundStatus === 'FAILED'

  async function handleRefund() {
    setLoading(true)
    setError(false)
    const result = await processMpRefundAction(orderId)
    setLoading(false)
    if (result.hasError) {
      setError(true)
      fetchPayerEmail()
    } else {
      setLocalSucceeded(true)
      router.refresh()
    }
  }

  async function fetchPayerEmail() {
    if (payerEmail !== null) return
    setLoadingEmail(true)
    const result = await getMpPaymentPayerAction(orderId, mpPaymentId)
    setLoadingEmail(false)
    if (!result.hasError && result.payload?.email) {
      setPayerEmail(result.payload.email)
    }
  }

  async function copyEmail() {
    if (!payerEmail) return
    try {
      await navigator.clipboard.writeText(payerEmail)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // clipboard unavailable — email is already visible as text
    }
  }

  if (succeeded) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 dark:border-emerald-800 dark:bg-emerald-950/40">
        <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
        <div className="flex flex-col gap-0.5 min-w-0">
          <p className="text-sm font-medium text-emerald-800 dark:text-emerald-300">{t('succeeded')}</p>
          {existingRefundAt && (
            <p className="text-xs text-emerald-700/70 dark:text-emerald-400/70">
              {formatAbsoluteDate(new Date(existingRefundAt), 'es-AR')}
            </p>
          )}
        </div>
      </div>
    )
  }

  if (failed) {
    return (
      <div className="flex flex-col gap-2.5 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-3">
        <p className="text-sm text-destructive">{t('failed')}</p>
        {payerEmail ? (
          <div className="flex items-center gap-2 rounded-md border border-border bg-background px-2.5 py-1.5">
            <p className="min-w-0 flex-1 truncate text-xs font-mono text-muted-foreground">{payerEmail}</p>
            <button
              type="button"
              onClick={copyEmail}
              className="shrink-0 text-muted-foreground hover:text-foreground transition-colors"
              title={t('copyEmail')}
            >
              <Copy className="size-3.5" />
            </button>
            {copied && <span className="text-xs text-emerald-600">{t('copied')}</span>}
          </div>
        ) : loadingEmail ? (
          <p className="text-xs text-muted-foreground">{t('loadingEmail')}</p>
        ) : null}
        <a
          href={MP_PORTAL_ACTIVITIES_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground underline underline-offset-2"
        >
          <ExternalLink className="size-3" />
          {t('failedLink')}
        </a>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-[#009EE3]/30 bg-[#009EE3]/5 px-3 py-3 dark:border-[#009EE3]/20">
      <div className="flex items-center gap-1.5">
        <SiMercadopago className="size-4 text-[#009EE3] shrink-0" />
        <p className="text-sm font-medium">{t('title')}</p>
      </div>
      <p className="text-xs text-muted-foreground">{t('description', { amount: formattedAmount })}</p>
      <Button
        size="sm"
        variant="outline"
        className={cn('mt-1 gap-1.5 self-start border-[#009EE3]/40 text-[#009EE3] hover:bg-[#009EE3]/10', loading && 'opacity-70')}
        onClick={handleRefund}
        disabled={loading || !canProcessRefunds}
      >
        {loading ? (
          <RefreshCw className="size-3.5 animate-spin" />
        ) : (
          <SiMercadopago className="size-3.5" />
        )}
        {loading ? t('processing') : t('button')}
      </Button>
      {!canProcessRefunds && (
        <p className="text-xs text-muted-foreground">{t('noPermission')}</p>
      )}
    </div>
  )
}
