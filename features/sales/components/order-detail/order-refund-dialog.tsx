'use client'

import { yupResolver } from '@hookform/resolvers/yup'
import { ArrowDownCircle, Copy, ExternalLink } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFormContext, useWatch } from 'react-hook-form'
import { SiMercadopago } from 'react-icons/si'

import { Button } from '@/features/global/components/button/button';
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/features/global/components/dialog/dialog'
import { Form, InputField, NumberField, SelectField, SwitchField } from '@/features/global/components/form'
import { formatCurrency } from '@/features/global/utils/format-currency'
import { getMpPaymentPayerAction } from '@/features/marketplace/actions/get-mp-payment-payer.action'
import { processMpRefundAction } from '@/features/marketplace/actions/process-mp-refund.action'
import { MP_PORTAL_ACTIVITIES_URL } from '@/features/marketplace/constants/mp-account-dashboard.constants'
import { createOrderRefundAction } from '@/features/sales/actions/create-order-refund.action'
import { getRefundReturnBranchOptionsAction } from '@/features/sales/actions/get-refund-return-branch-options.action'
import { RefundCashSourceField } from '@/features/sales/components/order-detail/refund-cash-source-field'
import { RefundItemsPicker } from '@/features/sales/components/order-detail/refund-items-picker'
import { ORDER_DETAIL_NO_CASH_CONTEXT } from '@/features/sales/constants/order-detail-cash.constants'
import { mpRefundSchema, refundOrderSchema } from '@/features/sales/schemas/order-management.schema'
import type { OrderDetailCashContext, OrderRefundDialogProps, OrderRefundLine, OrderRefundableEntry, RefundSelection, ReturnBranchState } from '@/features/sales/types/order-detail.types'
import type { MpRefundFormValues, RefundOrderFormValues, RefundReturnBranchOptions } from '@/features/sales/types/order-management.types'
import { pickDefaultRefundCashSource, showsCashRegisters } from '@/features/sales/utils/order-detail-cash'
import { computeSuggestedRefundAmount, parseRefundSelection } from '@/features/sales/utils/refund-selection'
import { cn } from '@/features/shadcn/utils/cn'

import type { RefundCashSource } from '@prisma/client'
import type { Resolver } from 'react-hook-form'

/** Picked lines, their parsed quantities and whether any of them can go back to stock. */
export function useRefundSelection(lines: OrderRefundLine[]) {
  const [selection, setSelection] = useState<RefundSelection>({})
  const items = useMemo(() => parseRefundSelection(lines, selection), [lines, selection])
  const canReturnToStock = useMemo(() => {
    const restockable = new Set(lines.filter((line) => line.canReturnToStock).map((line) => line.orderItemId))
    return items.some((item) => restockable.has(item.orderItemId))
  }, [lines, items])
  return { selection, setSelection, items, canReturnToStock }
}

/** Loads, when the dialog opens, whether this refund has to ask for the return branch. */
export function useReturnBranch(orderId: string, open: boolean): ReturnBranchState {
  const [options, setOptions] = useState<RefundReturnBranchOptions | null>(null)
  const [value, setValue] = useState('')
  useEffect(() => {
    if (!open) return
    let cancelled = false
    getRefundReturnBranchOptionsAction(orderId).then((result) => {
      if (cancelled || result.hasError || !result.payload) return
      setOptions(result.payload)
      setValue(result.payload.suggestedBranchId ?? '')
    })
    return () => {
      cancelled = true
    }
  }, [orderId, open])
  return { options, value, setValue }
}

export function ReturnToStockSwitch({ returnBranch }: { returnBranch: ReturnBranchState }) {
  const t = useTranslations('orders.detail.refundItems')
  const returnToStock = useWatch<{ returnToStock: boolean }, 'returnToStock'>({ name: 'returnToStock' })
  return (
    <>
      <SwitchField
        name="returnToStock"
        label={t('returnToStock')}
        description={t('returnToStockDescription')}
      />
      {returnToStock && returnBranch.options?.required && (
        <SelectField
          label={t('returnBranchLabel')}
          description={t('returnBranchDescription')}
          value={returnBranch.value}
          onChange={returnBranch.setValue}
          options={returnBranch.options.branches.map((b) => ({ value: b.id, label: b.name }))}
          isRequired
        />
      )}
    </>
  )
}

/**
 * The amount field follows the selection: it shows the suggested amount
 * (computeSuggestedRefundAmount) until the cashier types another one, and then
 * offers to go back to it. It only follows while the value is still the last
 * suggestion, so a typed amount is never overwritten.
 */
function RefundAmountField({ suggested, hasSelection, currency }: { suggested: number; hasSelection: boolean; currency: string }) {
  const t = useTranslations('orders')
  const { setValue, getValues } = useFormContext<RefundOrderFormValues>()
  const amount = useWatch<RefundOrderFormValues, 'amount'>({ name: 'amount' })
  const lastSuggested = useRef(suggested)

  useEffect(() => {
    if (suggested === lastSuggested.current) return
    const current = getValues('amount')
    const followsSuggestion = current == null || Math.round(current * 100) === Math.round(lastSuggested.current * 100)
    lastSuggested.current = suggested
    if (followsSuggestion) setValue('amount', suggested, { shouldValidate: true, shouldDirty: true })
  }, [suggested, getValues, setValue])

  const differs = amount == null || Math.round(amount * 100) !== Math.round(suggested * 100)

  return (
    <div className="flex flex-col gap-1.5">
      <NumberField
        name="amount"
        label={t('detail.paymentAmount')}
        placeholder="0.00"
        isRequired
      />
      {hasSelection && differs && (
        <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
          <span>{t('detail.refundItems.suggestedAmount', { amount: formatCurrency(suggested, 'es-AR', currency) })}</span>
          <Button
            variant="link"
            size="sm"
            className="h-auto p-0 text-xs"
            onClick={() => setValue('amount', suggested, { shouldValidate: true, shouldDirty: true })}
          >
            {t('detail.refundItems.recalculate')}
          </Button>
        </div>
      )}
    </div>
  )
}

/**
 * Refund through MercadoPago's API (A1-MP): all or part of what's left of the
 * payment. The amount follows the picked lines like the manual refund; the
 * whole of what's left goes as a full refund, less as a partial one.
 */
function MpRefundEntry({
  orderId,
  entry,
  currency,
  lines,
  refundableAmount,
  canProcessRefunds,
  onSuccess,
  hideHeader = false,
  returnBranch,
}: {
  orderId: string
  entry: OrderRefundableEntry
  currency: string
  lines: OrderRefundLine[]
  /** What's left of the whole order; a cash refund by hand also comes out of it. */
  refundableAmount: number
  canProcessRefunds: boolean
  onSuccess: () => void
  hideHeader?: boolean
  returnBranch: ReturnBranchState
}) {
  const t = useTranslations('orders')
  const { selection, setSelection, items, canReturnToStock } = useRefundSelection(lines)
  const maxAmount = Math.min(entry.remainingAmount, refundableAmount)
  const suggested = computeSuggestedRefundAmount(lines, items, maxAmount)
  // Stable: the global Form resets itself whenever defaultValues changes identity
  const defaultValues = useMemo(() => ({ amount: maxAmount, reason: '', returnToStock: true }), [maxAmount])
  const [error, setError] = useState(false)
  const [payerEmail, setPayerEmail] = useState<string | null>(null)
  const [loadingEmail, setLoadingEmail] = useState(false)
  const [copied, setCopied] = useState(false)

  const mpPaymentId = entry.mpPaymentId!
  const formattedAmount = formatCurrency(maxAmount, 'es-AR', currency)
  const isPartiallyRefunded = entry.remainingAmount < entry.amount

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
      <p className="text-xs text-muted-foreground">
        {isPartiallyRefunded
          ? t('detail.mpRefund.descriptionRemaining', {
              amount: formattedAmount,
              total: formatCurrency(entry.amount, 'es-AR', currency),
            })
          : t('detail.mpRefund.description', { amount: formattedAmount })}
      </p>

      {entry.pendingRefundAmount != null && (
        <p className="text-xs rounded-md border border-amber-300/60 bg-amber-50 px-2.5 py-2 text-amber-900 dark:border-amber-700/50 dark:bg-amber-950/40 dark:text-amber-200">
          {t('detail.mpRefund.pending', { amount: formatCurrency(entry.pendingRefundAmount, 'es-AR', currency) })}
        </p>
      )}

      {error && (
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
      )}

      <Form<MpRefundFormValues>
        resolver={yupResolver(mpRefundSchema) as Resolver<MpRefundFormValues>}
        formAction={async (data) => {
          return await processMpRefundAction({
            orderId,
            orderPaymentId: entry.orderPaymentId,
            // The whole of what's left goes without an amount: a full refund at MP
            amount: Math.round(data.amount * 100) >= Math.round(entry.remainingAmount * 100) ? undefined : data.amount,
            reason: data.reason?.trim() || undefined,
            items,
            returnToStock: canReturnToStock && data.returnToStock,
            returnBranchId: returnBranch.value || null,
          })
        }}
        onSuccess={onSuccess}
        onError={() => {
          setError(true)
          fetchPayerEmail()
        }}
        disabled={!canProcessRefunds}
        contentButton={t('detail.mpRefund.button')}
        footer="dialog"
        submitAction="confirm"
        submitButtonVariant="outline"
        submitButtonClassName={cn(
          'border-[#009EE3]/40 text-[#009EE3] hover:bg-[#009EE3]/10 dark:hover:bg-[#009EE3]/10',
          !canProcessRefunds && 'opacity-50',
        )}
        defaultValues={defaultValues}
        className="gap-3 pt-1"
      >
        {lines.length > 0 && (
          <RefundItemsPicker
            lines={lines}
            selection={selection}
            onSelectionChange={setSelection}
            currency={currency}
            disabled={!canProcessRefunds}
          />
        )}
        {canReturnToStock && <ReturnToStockSwitch returnBranch={returnBranch} />}
        {lines.length > 0 && items.length === 0 && (
          <p className="text-xs text-muted-foreground">{t('detail.refundItems.moneyOnlyHint')}</p>
        )}
        <RefundAmountField suggested={suggested} hasSelection={items.length > 0} currency={currency} />
        <InputField
          name="reason"
          label={t('detail.refundReason')}
          placeholder={t('detail.refundReasonPlaceholder')}
          as="textarea"
          rows={3}
        />
        {!canProcessRefunds && (
          <p className="text-xs text-muted-foreground">{t('detail.mpRefund.noPermission')}</p>
        )}
      </Form>
    </div>
  )
}

/** The money source of the manual refund, following the amount typed in the form (R4 warning). */
function ManualRefundCashSource({
  orderId,
  cashContext,
  value,
  onValueChange,
}: {
  orderId: string
  cashContext: OrderDetailCashContext
  value: RefundCashSource
  onValueChange: (value: RefundCashSource) => void
}) {
  const amount = useWatch<RefundOrderFormValues, 'amount'>({ name: 'amount' })
  return (
    <RefundCashSourceField
      orderId={orderId}
      cashContext={cashContext}
      value={value}
      onValueChange={onValueChange}
      amount={amount}
      source="REFUND"
    />
  )
}

function ManualRefundForm({
  orderId,
  refundableAmount,
  currency,
  lines,
  method,
  onSuccess,
  returnBranch,
  cashContext,
  defaultCashSource,
}: {
  orderId: string
  refundableAmount: number
  currency: string
  lines: OrderRefundLine[]
  method?: string | null
  onSuccess: () => void
  returnBranch: ReturnBranchState
  cashContext: OrderDetailCashContext
  defaultCashSource: RefundCashSource
}) {
  const t = useTranslations('orders')
  const { selection, setSelection, items, canReturnToStock } = useRefundSelection(lines)
  // Cash registers (§4.10, §6.2): with "Sin cajas" nothing is asked and nothing
  // is sent, so the refund goes exactly as before
  const showCashSource = showsCashRegisters(cashContext)
  const [cashSource, setCashSource] = useState<RefundCashSource>(defaultCashSource)
  const suggested = computeSuggestedRefundAmount(lines, items, refundableAmount)
  // Stable: the global Form resets itself whenever defaultValues changes identity
  const defaultValues = useMemo(
    () => ({ amount: refundableAmount, reason: '', returnToStock: true }),
    [refundableAmount],
  )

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
          items,
          returnToStock: canReturnToStock && data.returnToStock,
          returnBranchId: returnBranch.value || null,
          ...(showCashSource ? { cashSource } : {}),
        })
      }}
      onSuccess={onSuccess}
      contentButton={t('detail.actions.confirmRefund')}
      footer="dialog"
      submitAction="confirm"
      defaultValues={defaultValues}
    >
      <div className="space-y-4 py-4">
        {methodHint && (
          <p className="text-sm text-muted-foreground rounded-md border border-border bg-muted/40 px-3 py-2.5">
            {methodHint}
          </p>
        )}
        {lines.length > 0 && (
          <RefundItemsPicker
            lines={lines}
            selection={selection}
            onSelectionChange={setSelection}
            currency={currency}
          />
        )}
        {canReturnToStock && <ReturnToStockSwitch returnBranch={returnBranch} />}
        {lines.length > 0 && items.length === 0 && (
          <p className="text-xs text-muted-foreground">{t('detail.refundItems.moneyOnlyHint')}</p>
        )}
        <RefundAmountField suggested={suggested} hasSelection={items.length > 0} currency={currency} />
        {showCashSource && (
          <ManualRefundCashSource
            orderId={orderId}
            cashContext={cashContext}
            value={cashSource}
            onValueChange={setCashSource}
          />
        )}
        <InputField
          name="reason"
          label={t('detail.refundReason')}
          placeholder={t('detail.refundReasonPlaceholder')}
          as="textarea"
          rows={3}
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
  refundLines,
  canProcessRefunds,
  open,
  onOpenChange,
  onSuccess,
  cashContext = ORDER_DETAIL_NO_CASH_CONTEXT,
}: OrderRefundDialogProps) {
  const t = useTranslations('orders')
  const router = useRouter()
  const returnBranch = useReturnBranch(orderId, open)

  function handleSuccess() {
    onOpenChange(false)
    onSuccess?.()
    router.refresh()
  }

  // A MercadoPago payment with something left to refund takes over the dialog
  // (in parts, A1-MP); once it's all given back, what's left of the balance
  // (a cash payment of the same sale) goes by hand
  const mpEntry = entries.find((e) => e.method === 'MERCADOPAGO' && e.mpPaymentId && !e.alreadyRefunded)
  const hasMpWithId = !!mpEntry

  const nonMpEntries = entries.filter((e) => !(e.method === 'MERCADOPAGO' && e.mpPaymentId))
  const primaryMethod = nonMpEntries.length === 1 ? nonMpEntries[0].method : null
  // From the drawer only when the viewer has an open shift and what is left to
  // give back was charged in cash (cash registers §6.2); they can change it
  const defaultCashSource = pickDefaultRefundCashSource(
    nonMpEntries.filter((e) => !e.alreadyRefunded).map((e) => e.method),
    cashContext,
  )

  return (
    <Dialog responsive="drawer-mobile" open={open} onOpenChange={onOpenChange}>
      <DialogContent
        size={refundLines.length > 0 ? 'md' : 'sm'}
        // The Mercado Pago tint goes on as a background image over the dialog's
        // opaque bg-card: a translucent bg color would replace it and let the
        // page behind show through (stage 20 manual test)
        className={
          hasMpWithId
            ? 'border-[#009EE3]/25 bg-linear-to-b from-[#009EE3]/5 to-[#009EE3]/5 dark:from-[#009EE3]/10 dark:to-[#009EE3]/10'
            : undefined
        }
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
        <DialogBody>

          {hasMpWithId ? (
            <MpRefundEntry
              orderId={orderId}
              entry={mpEntry}
              currency={currency}
              lines={refundLines}
              refundableAmount={refundableAmount}
              canProcessRefunds={canProcessRefunds}
              onSuccess={handleSuccess}
              hideHeader
              returnBranch={returnBranch}
            />
          ) : (
            <ManualRefundForm
              orderId={orderId}
              refundableAmount={refundableAmount}
              currency={currency}
              lines={refundLines}
              method={primaryMethod}
              onSuccess={handleSuccess}
              returnBranch={returnBranch}
              cashContext={cashContext}
              defaultCashSource={defaultCashSource}
            />
          )}
        </DialogBody>
      </DialogContent>
    </Dialog>
  )
}
