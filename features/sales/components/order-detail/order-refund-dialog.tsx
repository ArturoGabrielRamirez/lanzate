'use client'

import { yupResolver } from '@hookform/resolvers/yup'
import { ArrowDownCircle, CheckCircle2, Copy, ExternalLink, RefreshCw } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { SiMercadopago } from 'react-icons/si'

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/features/global/components/dialog/dialog'
import { Form, InputField, NumberField, SwitchField } from '@/features/global/components/form'
import { Button } from '@/features/global/components/button/button'
import { Label } from '@/features/shadcn/components/ui/label'
import { Switch } from '@/features/shadcn/components/ui/switch'
import { Textarea } from '@/features/shadcn/components/ui/textarea'
import { formatCurrency } from '@/features/global/utils/format-currency'
import { formatAbsoluteDate } from '@/features/global/utils/date-formatting'
import { cn } from '@/features/shadcn/utils/cn'
import { getMpPaymentPayerAction } from '@/features/marketplace/actions/get-mp-payment-payer.action'
import { processMpRefundAction } from '@/features/marketplace/actions/process-mp-refund.action'
import { MP_PORTAL_ACTIVITIES_URL } from '@/features/marketplace/constants/mp-account-dashboard.constants'
import { createOrderRefundAction } from '@/features/sales/actions/create-order-refund.action'
import { refundOrderSchema } from '@/features/sales/schemas/order-management.schema'
import type { OrderRefundDialogProps, OrderRefundableEntry } from '@/features/sales/types/order-detail.types'
import type { RefundOrderFormValues } from '@/features/sales/types/order-management.types'

import type { Resolver } from 'react-hook-form'

function MpRefundEntry({
  orderId,
  entry,
  currency,
  canProcessRefunds,
  onSuccess,
}: {
  orderId: string
  entry: OrderRefundableEntry
  currency: string
  canProcessRefunds: boolean
  onSuccess: () => void
}) {
  const t = useTranslations('orders.detail.mpRefund')
  const tOrders = useTranslations('orders.detail')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)
  const [localSucceeded, setLocalSucceeded] = useState(false)
  const [payerEmail, setPayerEmail] = useState<string | null>(null)
  const [loadingEmail, setLoadingEmail] = useState(false)
  const [copied, setCopied] = useState(false)
  const [reason, setReason] = useState('')
  const [itemsReturned, setItemsReturned] = useState(true)

  const mpPaymentId = entry.mpPaymentId!
  const formattedAmount = formatCurrency(entry.amount, 'es-AR', currency)
  const succeeded = localSucceeded || entry.existingRefundStatus === 'SUCCEEDED'
  const failed = error || entry.existingRefundStatus === 'FAILED'

  async function handleRefund() {
    setLoading(true)
    setError(false)
    const result = await processMpRefundAction({
      orderId,
      reason: reason.trim() || undefined,
      stockReturnMode: itemsReturned ? 'RESTOCK_ALL' : 'NONE',
    })
    setLoading(false)
    if (result.hasError) {
      setError(true)
      fetchPayerEmail()
    } else {
      setLocalSucceeded(true)
      onSuccess()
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

      <div className="flex flex-col gap-3 pt-1">
        <div className="flex flex-col gap-1">
          <Label htmlFor="mp-refund-reason" className="text-xs font-medium">
            {tOrders('refundReason')}
          </Label>
          <Textarea
            id="mp-refund-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={tOrders('refundReasonPlaceholder')}
            rows={3}
            className="text-sm resize-none"
            disabled={loading}
          />
        </div>

        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label htmlFor="mp-items-returned" className="text-xs font-medium">
              {tOrders('itemsReturned')}
            </Label>
            <p className="text-xs text-muted-foreground">{tOrders('itemsReturnedDescription')}</p>
          </div>
          <Switch
            id="mp-items-returned"
            checked={itemsReturned}
            onCheckedChange={setItemsReturned}
            disabled={loading}
          />
        </div>
      </div>

      <Button
        size="sm"
        variant="outline"
        className={cn('mt-1 gap-1.5 self-start border-[#009EE3]/40 text-[#009EE3] hover:bg-[#009EE3]/10', loading && 'opacity-70')}
        onClick={handleRefund}
        disabled={loading || !canProcessRefunds}
      >
        {loading ? <RefreshCw className="size-3.5 animate-spin" /> : <SiMercadopago className="size-3.5" />}
        {loading ? t('processing') : t('button')}
      </Button>
      {!canProcessRefunds && (
        <p className="text-xs text-muted-foreground">{t('noPermission')}</p>
      )}
    </div>
  )
}

function ManualRefundForm({
  orderId,
  currency,
  refundableAmount,
  onSuccess,
}: {
  orderId: string
  currency: string
  refundableAmount: number
  onSuccess: () => void
}) {
  const t = useTranslations('orders')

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

  return (
    <Dialog responsive="drawer-mobile" open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ArrowDownCircle className="h-5 w-5 text-primary" />
            {t('detail.actions.refund')}
          </DialogTitle>
          {!hasMpWithId && (
            <DialogDescription>
              {t('detail.refundDescriptionManual')}
            </DialogDescription>
          )}
        </DialogHeader>

        {hasMpWithId ? (
          <div className="py-2">
            <MpRefundEntry
              orderId={orderId}
              entry={mpEntry}
              currency={currency}
              canProcessRefunds={canProcessRefunds}
              onSuccess={handleSuccess}
            />
          </div>
        ) : (
          <ManualRefundForm
            orderId={orderId}
            currency={currency}
            refundableAmount={refundableAmount}
            onSuccess={handleSuccess}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
