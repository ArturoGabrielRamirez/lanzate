'use client'

import { yupResolver } from '@hookform/resolvers/yup'
import { ArrowDownCircle, CheckCircle2, Copy, ExternalLink } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { SiMercadopago } from 'react-icons/si'

import { Button } from '@/features/global/components/button/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/features/global/components/dialog/dialog'
import { Form, InputField, NumberField, SwitchField } from '@/features/global/components/form'
import { formatAbsoluteDate } from '@/features/global/utils/date-formatting'
import { formatCurrency } from '@/features/global/utils/format-currency'
import { getMpPaymentPayerAction } from '@/features/marketplace/actions/get-mp-payment-payer.action'
import { processMpRefundAction } from '@/features/marketplace/actions/process-mp-refund.action'
import { MP_PORTAL_ACTIVITIES_URL } from '@/features/marketplace/constants/mp-account-dashboard.constants'
import { createOrderRefundAction } from '@/features/sales/actions/create-order-refund.action'
import { mpRefundSchema, refundOrderSchema } from '@/features/sales/schemas/order-management.schema'
import type { OrderRefundDialogProps, OrderRefundableEntry } from '@/features/sales/types/order-detail.types'
import type { MpRefundFormValues, RefundOrderFormValues } from '@/features/sales/types/order-management.types'
import { cn } from '@/features/shadcn/utils/cn'

import type { Resolver } from 'react-hook-form'

function MpRefundEntry({
  orderId,
  entry,
  currency,
  canProcessRefunds,
  onSuccess,
  hideHeader = false,
}: {
  orderId: string
  entry: OrderRefundableEntry
  currency: string
  canProcessRefunds: boolean
  onSuccess: () => void
  hideHeader?: boolean
}) {
  const t = useTranslations('orders')
  const [error, setError] = useState(false)
  const [localSucceeded, setLocalSucceeded] = useState(false)
  const [payerEmail, setPayerEmail] = useState<string | null>(null)
  const [loadingEmail, setLoadingEmail] = useState(false)
  const [copied, setCopied] = useState(false)

  const mpPaymentId = entry.mpPaymentId!
  const formattedAmount = formatCurrency(entry.amount, 'es-AR', currency)
  const succeeded = localSucceeded || entry.existingRefundStatus === 'SUCCEEDED'
  const failed = error || entry.existingRefundStatus === 'FAILED'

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
          <p className="text-sm font-medium text-emerald-800 dark:text-emerald-300">{t('detail.mpRefund.succeeded')}</p>
          {entry.existingRefundAt && (
            <p className="text-xs text-emerald-700/70 dark:text-emerald-400/70">
              {formatAbsoluteDate(new Date(entry.existingRefundAt), 'es-AR')}
            </p>
          )}
          {entry.existingMpRefundId && (
            <p className="text-xs font-mono text-emerald-700/60 dark:text-emerald-400/60 truncate">
              #{entry.existingMpRefundId}
            </p>
          )}
        </div>
      </div>
    )
  }

  if (failed) {
    return (
      <div className="flex flex-col gap-2.5 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-3">
        <p className="text-sm text-destructive">{t('detail.mpRefund.failed')}</p>
        {payerEmail ? (
          <div className="flex items-center gap-2 rounded-md border border-border bg-background px-2.5 py-1.5">
            <p className="min-w-0 flex-1 truncate text-xs font-mono text-muted-foreground">{payerEmail}</p>
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={copyEmail}
              title={t('detail.mpRefund.copyEmail')}
              aria-label={t('detail.mpRefund.copyEmail')}
              className="shrink-0 text-muted-foreground!"
            >
              <Copy className="size-3.5" />
            </Button>
            {copied && <span className="text-xs text-emerald-600">{t('detail.mpRefund.copied')}</span>}
          </div>
        ) : loadingEmail ? (
          <p className="text-xs text-muted-foreground">{t('detail.mpRefund.loadingEmail')}</p>
        ) : null}
        <a
          href={MP_PORTAL_ACTIVITIES_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground underline underline-offset-2"
        >
          <ExternalLink className="size-3" />
          {t('detail.mpRefund.failedLink')}
        </a>
      </div>
    )
  }

  return (
    <div className={cn(
      'flex flex-col gap-2',
      !hideHeader && 'rounded-lg border border-[#009EE3]/30 bg-[#009EE3]/5 px-3 py-3 dark:border-[#009EE3]/20',
    )}>
      {!hideHeader && (
        <div className="flex items-center gap-1.5">
          <SiMercadopago className="size-4 text-[#009EE3] shrink-0" />
          <p className="text-sm font-medium">{t('detail.mpRefund.title')}</p>
        </div>
      )}
      <p className="text-xs text-muted-foreground">{t('detail.mpRefund.description', { amount: formattedAmount })}</p>

      <Form<MpRefundFormValues>
        resolver={yupResolver(mpRefundSchema) as Resolver<MpRefundFormValues>}
        formAction={async (data) => {
          return await processMpRefundAction({
            orderId,
            reason: data.reason?.trim() || undefined,
            stockReturnMode: data.itemsReturned ? 'RESTOCK_ALL' : 'NONE',
          })
        }}
        onSuccess={() => {
          setLocalSucceeded(true)
          onSuccess()
        }}
        onError={() => {
          setError(true)
          fetchPayerEmail()
        }}
        disabled={!canProcessRefunds}
        contentButton={t('detail.mpRefund.button')}
        submitButtonVariant="outline"
        submitButtonClassName={cn(
          'border-[#009EE3]/40 text-[#009EE3] hover:bg-[#009EE3]/10 dark:hover:bg-[#009EE3]/10',
          !canProcessRefunds && 'opacity-50',
        )}
        defaultValues={{ reason: '', itemsReturned: true }}
        className="gap-3 pt-1"
      >
        <InputField
          name="reason"
          label={t('detail.refundReason')}
          placeholder={t('detail.refundReasonPlaceholder')}
          as="textarea"
          rows={3}
        />
        <SwitchField
          name="itemsReturned"
          label={t('detail.itemsReturned')}
          description={t('detail.itemsReturnedDescription')}
        />
        {!canProcessRefunds && (
          <p className="text-xs text-muted-foreground">{t('detail.mpRefund.noPermission')}</p>
        )}
      </Form>
    </div>
  )
}

function ManualRefundForm({
  orderId,
  refundableAmount,
  method,
  onSuccess,
}: {
  orderId: string
  refundableAmount: number
  method?: string | null
  onSuccess: () => void
}) {
  const t = useTranslations('orders')

  const methodHint =
    method === 'CARD'
      ? t('detail.refundMethodHintCard')
      : method === 'TRANSFER'
        ? t('detail.refundMethodHintTransfer')
        : null

  return (
    <Form<RefundOrderFormValues>
      resolver={yupResolver(refundOrderSchema) as Resolver<RefundOrderFormValues>}
      formAction={async (data) => {
        return await createOrderRefundAction({
          orderId,
          amount: data.amount,
          reason: data.reason,
          stockReturnMode: data.itemsReturned ? 'RESTOCK_ALL' : 'NONE',
        })
      }}
      onSuccess={onSuccess}
      contentButton={t('detail.actions.confirmRefund')}
      defaultValues={{
        amount: refundableAmount,
        reason: '',
        itemsReturned: true,
      }}
    >
      <div className="space-y-4 py-4">
        {methodHint && (
          <p className="text-sm text-muted-foreground rounded-md border border-border bg-muted/40 px-3 py-2.5">
            {methodHint}
          </p>
        )}
        <NumberField
          name="amount"
          label={t('detail.paymentAmount')}
          placeholder="0.00"
          isRequired
          autoFocus
        />
        <InputField
          name="reason"
          label={t('detail.refundReason')}
          placeholder={t('detail.refundReasonPlaceholder')}
          as="textarea"
          rows={4}
        />
        <SwitchField
          name="itemsReturned"
          label={t('detail.itemsReturned')}
          description={t('detail.itemsReturnedDescription')}
        />
      </div>
    </Form>
  )
}

export function OrderRefundDialog({
  orderId,
  currency,
  refundableAmount,
  entries,
  canProcessRefunds,
  open,
  onOpenChange,
  onSuccess,
}: OrderRefundDialogProps) {
  const t = useTranslations('orders')
  const router = useRouter()

  function handleSuccess() {
    onOpenChange(false)
    onSuccess?.()
    router.refresh()
  }

  const mpEntry = entries.find((e) => e.method === 'MERCADOPAGO' && e.mpPaymentId)
  const hasMpWithId = !!mpEntry

  const nonMpEntries = entries.filter((e) => !(e.method === 'MERCADOPAGO' && e.mpPaymentId))
  const primaryMethod = nonMpEntries.length === 1 ? nonMpEntries[0].method : null

  return (
    <Dialog responsive="drawer-mobile" open={open} onOpenChange={onOpenChange}>
      <DialogContent
        size="sm"
        className={hasMpWithId ? 'border-[#009EE3]/25 bg-[#009EE3]/5 dark:bg-[#009EE3]/10' : undefined}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {hasMpWithId ? (
              <>
                <SiMercadopago className="size-5 text-[#009EE3] shrink-0" />
                <span className="text-[#009EE3]">{t('detail.mpRefund.title')}</span>
              </>
            ) : (
              <>
                <ArrowDownCircle className="h-5 w-5 text-primary" />
                {t('detail.actions.refund')}
              </>
            )}
          </DialogTitle>
          {!hasMpWithId && (
            <DialogDescription>
              {t('detail.refundDescriptionManual')}
            </DialogDescription>
          )}
        </DialogHeader>

        {hasMpWithId ? (
          <MpRefundEntry
            orderId={orderId}
            entry={mpEntry}
            currency={currency}
            canProcessRefunds={canProcessRefunds}
            onSuccess={handleSuccess}
            hideHeader
          />
        ) : (
          <ManualRefundForm
            orderId={orderId}
            refundableAmount={refundableAmount}
            method={primaryMethod}
            onSuccess={handleSuccess}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
