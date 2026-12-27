"use client"

import {
  AlertTriangle,
  ChevronDown,
  DollarSign,
  Plus,
  Trash2,
} from 'lucide-react'
import { Info } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Fragment, useCallback, useEffect, useMemo, useRef } from 'react'
import { useState } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'

import { Button } from '@/features/global/components/button/button'
import { CopyButton } from '@/features/global/components/button/copy-button'
import { NumberField, SelectField } from '@/features/global/components/form'
import { Item } from '@/features/global/components/item/item'
import { InlineShortcut, ShortcutHint, WithShortcut } from '@/features/global/components/keyboard-shortcuts/shortcut-hint'
import { PopoverDrawer } from '@/features/global/components/popover-drawer/popover-drawer'
import { ToggleGroup } from '@/features/global/components/toggle-group/toggle-group'
import { Text } from '@/features/global/components/typography/text/text'
import { Typography } from '@/features/global/components/typography/typography/typography'
import { FIELD_RADIUS_CLASSNAME } from '@/features/global/constants/form-field.constants'
import { formatCurrency } from '@/features/global/utils/format-currency'
import { MpDynamicQrBlock } from '@/features/marketplace/components/mp-dynamic-qr-block'
import { MpTransferCandidatesList } from '@/features/marketplace/components/mp-transfer-candidates-list'
import { useIsOnline } from '@/features/offline/hooks/use-is-online'
import { BalanceBar } from '@/features/sales/components/checkout-form/balance-bar'
import { AddressItem } from '@/features/sales/components/checkout-form/item-suffixes/address-item'
import { BranchItem } from '@/features/sales/components/checkout-form/item-suffixes/branch-item'
import { CustomerItem } from '@/features/sales/components/checkout-form/item-suffixes/customer-item'
import { DateItem } from '@/features/sales/components/checkout-form/item-suffixes/date-item'
import { DigitalEmailItem } from '@/features/sales/components/checkout-form/item-suffixes/digital-email-item'
import { ModalityItem } from '@/features/sales/components/checkout-form/item-suffixes/modality-item'
import { NotesItem } from '@/features/sales/components/checkout-form/item-suffixes/notes-item'
import { PaymentItem } from '@/features/sales/components/checkout-form/item-suffixes/payment-item'
import { PaymentCollectionCard } from '@/features/sales/components/checkout-form/payment-collection-card'
import { usePosCheckoutContext } from '@/features/sales/components/checkout-form/pos-checkout-provider'
import {
  ALL_CHECKOUT_MODES,
  MODES_ALLOW_PARTIAL,
} from '@/features/sales/constants/checkout-form'
import { CHECKOUT_MODE_ICONS } from '@/features/sales/constants/checkout-mode-icons.constants'
import { MODES_WITHOUT_PAYMENT } from '@/features/sales/constants/pos'
import { useDepositPrefill } from '@/features/sales/hooks/use-deposit-prefill'
import { useSurchargedPaymentRows } from '@/features/sales/hooks/use-surcharged-payment-rows'
import { paymentCellFocus } from '@/features/sales/stores/payment-cell-focus'
import { paymentNavActive } from '@/features/sales/stores/payment-nav-active'
import { usePosUiStore } from '@/features/sales/stores/pos-ui-store'
import type { CheckoutSingleStepProps } from '@/features/sales/types/checkout-form.types'
import { paymentMethodKey } from '@/features/sales/utils/payment-method-key'
import { resolveMethodLabels, resolvePaymentMethods } from '@/features/sales/utils/resolve-payment-methods'
import { toPosPaymentMethods } from '@/features/sales/utils/to-pos-payment-methods'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/features/shadcn/components/ui/collapsible'
import {
  DropDrawer,
  DropDrawerContent,
  DropDrawerItem,
  DropDrawerTrigger,
} from '@/features/shadcn/components/ui/dropdrawer'
import { cn } from '@/features/shadcn/utils/cn'


export function CheckoutSingleStep({ orderTotal, storeId, branches, branchId, showDeliveryError, hasDigital = false, allDigital = false, branchPaymentMethods, checkoutSettings, methodsStatus, usingSavedData = false, onRetryMethods, selectedStore, mpFeeRate, onClearCart, onMpQrPaid }: CheckoutSingleStepProps) {
  const tPay = useTranslations('store.sales.pos')
  const tCheckout = useTranslations('store.sales.pos.checkout')
  const tMpQr = useTranslations('store.sales.pos.payment.mpQr')
  const tOffline = useTranslations('offline')
  const { values, setValues } = usePosCheckoutContext()
  const mpPaymentMode = usePosUiStore((s) => s.mpPaymentMode)
  // No MP connection → no dynamic QR nor transfer matching, only the data the
  // store set by hand (M21). Unknown (store data cached before this field) keeps
  // the connected behavior, as before.
  const isMpConnected = selectedStore?.isMpConnected !== false
  const setMpPaymentMode = usePosUiStore((s) => s.setMpPaymentMode)

  // payLaterEnabled/reservationsEnabled: DB default = true → optimistic while loading
  const payLaterEnabled = checkoutSettings?.payLaterEnabled !== false
  const reservationsEnabled = checkoutSettings?.reservationsEnabled !== false
  // multiplePaymentsEnabled: DB default = false → pessimistic while loading (hide button)
  const multiplePaymentsEnabled = checkoutSettings?.multiplePaymentsEnabled === true
  const availableModes = ALL_CHECKOUT_MODES.filter(
    (m) => (payLaterEnabled || m !== 'UNPAID') && (reservationsEnabled || m !== 'RESERVED')
  )

  const CurrentModeIcon = CHECKOUT_MODE_ICONS[values.checkoutMode]

  const modeRequiresPayment = !MODES_WITHOUT_PAYMENT.includes(
    values.checkoutMode as (typeof MODES_WITHOUT_PAYMENT)[number]
  )
  const modeAllowsPartial = MODES_ALLOW_PARTIAL.includes(
    values.checkoutMode as (typeof MODES_ALLOW_PARTIAL)[number]
  )

  // Payment-method surcharges (point 14): what to collect is the sale plus the
  // rows' surcharges; rows propose and swap amounts with the same rule
  const {
    allocatedTotal,
    collectTotal,
    surchargeTotal,
    rowSurcharges,
    newPaymentRow,
    singlePaymentRow,
    updatePaymentRow,
  } = useSurchargedPaymentRows({ orderTotal, branchPaymentMethods, modeRequiresPayment })

  // Default deposit: choosing "Reservar" proposes total x % / 100 in the row (editable)
  useDepositPrefill({ percent: selectedStore?.depositDefaultPercent, orderTotal, buildRow: singlePaymentRow })

  const isBalanced = Math.abs(allocatedTotal - collectTotal) < 0.01
  const isOver = allocatedTotal > collectTotal + 0.01

  const totalColor = !modeRequiresPayment
    ? 'text-primary'
    : isOver
      ? 'text-amber-600 dark:text-amber-400'
      : isBalanced
        ? 'text-emerald-600 dark:text-emerald-400'
        : modeAllowsPartial
          ? 'text-amber-600 dark:text-amber-400'
          : 'text-destructive'

  const addPaymentRow = useCallback(() => {
    const row = newPaymentRow('CASH')
    justAddedRowIdRef.current = row.id
    setValues({ payments: [...values.payments, row] })
  }, [values.payments, newPaymentRow, setValues])

  const removePaymentRow = useCallback(
    (id: string) => setValues({ payments: values.payments.filter((r) => r.id !== id) }),
    [values.payments, setValues]
  )


  // M — open the mode selector dropdown via controlled open state
  const [modeOpen, setModeOpen] = useState(false)
  useHotkeys('m', (e) => { e.preventDefault(); setModeOpen(true) }, { enableOnFormTags: false })

  // + / = — add a new payment row
  useHotkeys(
    'plus,equal',
    (e) => { e.preventDefault(); addPaymentRow() },
    { enableOnFormTags: false, enabled: modeRequiresPayment },
    [addPaymentRow, modeRequiresPayment]
  )

  // - — remove the last payment row (only when more than one exists)
  useHotkeys(
    'minus',
    (e) => {
      if (values.payments.length <= 1) return
      e.preventDefault()
      removePaymentRow(values.payments[values.payments.length - 1].id)
    },
    { enableOnFormTags: false, enabled: modeRequiresPayment },
    [values.payments, removePaymentRow, modeRequiresPayment]
  )

  // ─── Payment row navigator ────────────────────────────────────────────────
  // Single-level keyboard navigation for the payment rows section:
  //
  // R        → focus the amount (spinbutton) of the first row directly
  // ↑ / ↓   → move to the previous / next row's amount (no-op if only one row)
  // ←        → go to the method selector (Select trigger) of the same row
  // →        → go to the amount (spinbutton) of the same row
  // Enter    → on spinbutton: confirm checkout (handled by global hotkey in parent)
  //            on Select trigger: open dropdown (native Radix behavior)
  // Esc      → blur — exit the section entirely
  // ─────────────────────────────────────────────────────────────────────────

  // focusedRowId — any DOM focus inside a row container (drives orange border).
  // focusedAmountRowId — specifically the amount spinbutton (drives paymentCellFocus).
  const [focusedRowId, setFocusedRowId] = useState<string | null>(null)
  const [focusedAmountRowId, setFocusedAmountRowId] = useState<string | null>(null)

  useEffect(() => {
    paymentCellFocus.set(focusedAmountRowId !== null)
  }, [focusedAmountRowId])

  // Keep paymentNavActive in sync — blocks dialog close when any payment field is active.
  useEffect(() => {
    paymentNavActive.set(focusedRowId !== null)
  }, [focusedRowId])

  // Field-level key handler — document capture so e.stopPropagation() prevents
  // React Aria's element-level handlers from also seeing the event.
  //
  // Spinbutton (amount):
  //   ↑ → prev row's amount (or no-op if first row)
  //   ↓ → next row's amount (or no-op if last row)
  //   ← → method selector of same row
  //   Enter / Esc → blur (exit section)
  //
  // Select trigger (method):
  //   → → amount of same row
  //   ↑ → prev row's amount (or no-op if first row, prevents Radix opening dropdown)
  //   ↓ → next row's amount (or no-op if last row, prevents Radix opening dropdown)
  //   Esc → blur (exit section)
  //   Enter / Space → not intercepted; Radix opens dropdown natively
  useEffect(() => {
    const focusAmount = (rowId: string) => {
      // React Aria renders the input with role="spinbutton"; fallback to any visible input in case
      // the attribute differs across React Aria versions. Radix Select renders a hidden input too,
      // so we exclude [type="hidden"].
      const input =
        document.querySelector<HTMLInputElement>(`[data-payment-row="${rowId}"] [role="spinbutton"]`) ??
        document.querySelector<HTMLInputElement>(`[data-payment-row="${rowId}"] input:not([type="hidden"])`)
      if (!input) return
      // rAF ensures focus is applied AFTER Radix's FocusScope has settled its own redirect,
      // which can run synchronously on the same keydown event.
      requestAnimationFrame(() => { input.focus(); input.select() })
    }

    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement

      // C — jump to the amount of the first payment row (global within the checkout dialog)
      // Uses native capture instead of useHotkeys to avoid shadowing by the POS-level C handler.
      // No stopPropagation: the POS-level C is disabled via `enabled: false` when checkout is open.
      if (e.key === 'c' || e.key === 'C') {
        const isFormTag = ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
        const isInsideDropdown = !!target.closest('[data-slot="drop-drawer-content"], [data-radix-popper-content-wrapper]')
        const alreadyInRow = !!target.closest('[data-payment-row]')
        if (!isFormTag && !isInsideDropdown && !alreadyInRow && modeRequiresPayment && values.payments.length > 0) {
          e.preventDefault()
          focusAmount(values.payments[0].id)
          return
        }
      }

      const rowEl = target.closest<HTMLElement>('[data-payment-row]')
      if (!rowEl) return

      const rowId = rowEl.getAttribute('data-payment-row')!
      const rowIdx = values.payments.findIndex(r => r.id === rowId)
      // React Aria may not set role="spinbutton"; detect amount input by being an INPUT inside [data-payment-row]
      const isSpinbutton =
        target.getAttribute('role') === 'spinbutton' ||
        target.tagName === 'INPUT'
      const isSelectTrigger = target.getAttribute('data-slot') === 'select-trigger'

      if (!isSpinbutton && !isSelectTrigger) return

      if (isSpinbutton) {
        switch (e.key) {
          case 'ArrowUp':
            e.preventDefault()
            e.stopPropagation()
            if (rowIdx > 0) focusAmount(values.payments[rowIdx - 1].id)
            return

          case 'ArrowDown':
            e.preventDefault()
            e.stopPropagation()
            if (rowIdx < values.payments.length - 1) focusAmount(values.payments[rowIdx + 1].id)
            return

          case 'ArrowLeft':
            e.preventDefault()
            e.stopPropagation()
            rowEl.querySelector<HTMLElement>('[data-slot="select-trigger"]')?.focus()
            return

          case 'Enter':
          case 'Escape':
            e.preventDefault()
            e.stopPropagation()
            target.blur()
            return
        }
        return
      }

      if (isSelectTrigger) {
        switch (e.key) {
          case 'ArrowRight':
            e.preventDefault()
            e.stopPropagation()
            focusAmount(rowId)
            return

          case 'ArrowUp':
            e.preventDefault()
            e.stopPropagation()
            if (rowIdx > 0) focusAmount(values.payments[rowIdx - 1].id)
            return

          case 'ArrowDown':
            e.preventDefault()
            e.stopPropagation()
            if (rowIdx < values.payments.length - 1) focusAmount(values.payments[rowIdx + 1].id)
            return

          case 'Escape':
            e.preventDefault()
            e.stopPropagation()
            target.blur()
            return
        }
      }
    }

    document.addEventListener('keydown', handler, { capture: true })
    return () => document.removeEventListener('keydown', handler, { capture: true })
  }, [values.payments, modeRequiresPayment])

  // Resolve active payment methods — falls back to all 6 if the request got no answer (offline).
  // When the server answered with an error nothing is offered (spec 4.6).
  const activeMethods = useMemo(
    () => methodsStatus === 'error' ? [] : resolvePaymentMethods(branchPaymentMethods, checkoutSettings?.fiadoEnabled),
    [methodsStatus, branchPaymentMethods, checkoutSettings?.fiadoEnabled]
  )

  // POS-safe rows (internalNote stripped) for collection data card
  const posPaymentMethods = useMemo(
    () => branchPaymentMethods ? toPosPaymentMethods(branchPaymentMethods) : undefined,
    [branchPaymentMethods]
  )

  const defaultLabels: Record<string, string> = {
    CASH: tPay('payment.cash'),
    CARD: tPay('payment.card'),
    TRANSFER: tPay('payment.transfer'),
    MERCADOPAGO: tPay('payment.mercadopago'),
    OTHER: tPay('payment.other'),
    ACCOUNT: tPay('payment.account'),
  }
  const methodLabels = useMemo(
    () => resolveMethodLabels(activeMethods, defaultLabels, branchPaymentMethods),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeMethods, branchPaymentMethods]
  )

  // Auto-initialize first payment row when mode requires payment and list is empty
  useEffect(() => {
    if (!modeRequiresPayment || values.payments.length > 0 || activeMethods.length === 0) return
    setValues({
      payments: [singlePaymentRow(activeMethods[0])],
    })
  }, [modeRequiresPayment, activeMethods, values.payments.length, singlePaymentRow, setValues])

  const isDelivery = values.fulfillmentType === 'DELIVERY'

  // Methods saved on the device: Mercado Pago cannot confirm a payment without a connection.
  // The summary item says it in two words; the QR panel carries the full explanation.
  const isOnline = useIsOnline()
  const mpOffline = usingSavedData && !isOnline && values.payments.some((row) => row.method === 'MERCADOPAGO')
  const mpOfflineNotice = mpOffline ? tOffline('pos.mpNeedsConnection') : undefined

  const [paymentOpen, setPaymentOpen] = useState(true)

  const justAddedRowIdRef = useRef<string | null>(null)

  // Focus the amount input of a newly added payment row
  useEffect(() => {
    const id = justAddedRowIdRef.current
    if (!id) return
    justAddedRowIdRef.current = null
    const el =
      document.querySelector<HTMLInputElement>(`[data-payment-row="${id}"] [role="spinbutton"]`) ??
      document.querySelector<HTMLInputElement>(`[data-payment-row="${id}"] input:not([type="hidden"])`)
    el?.focus()
    el?.select()
  }, [values.payments.length])

  return (
    <div className="p-3 md:px-6 md:py-6 overflow-y-auto max-h-[62dvh] flex flex-col gap-2">

      <div className="grid grid-cols-2 lg:grid-cols-[1fr_auto_1fr] gap-6 border-b pb-4 md:pb-6">

        {/* Left col: Modalidad · Sucursal · Fecha · Cliente. A line between items (not above the notes under them) */}
        <div className="[&>[data-slot=item]~[data-slot=item]]:border-t-border">
          {allDigital ? (
            <Text size="caption" className="px-1.5 py-1">{tCheckout('digital.onlyDigital')}</Text>
          ) : (
            <>
              <ModalityItem />
              {!isDelivery && <BranchItem branches={branches} currentBranchId={branchId} />}
              <DateItem />
            </>
          )}
          <CustomerItem />
          {hasDigital && <DigitalEmailItem />}
          {isDelivery && !allDigital && <AddressItem showDeliveryError={showDeliveryError} />}
        </div>

        <div className="h-full grow w-0.5 bg-border hidden md:block" />

        {/* Right col: Notas · Tipo de orden · Pago · Total */}
        <div className="[&>[data-slot=item]~[data-slot=item]]:border-t-border">
          <NotesItem />
          <Item
            size="sm"
            variant="plain"
            className='py-1 px-1.5'
            hover="none"
            padding="sm"
            rounded="control"
            icon={<CurrentModeIcon size={16} />}
            iconVariant='primary'
            layout="horizontal"
            label={tCheckout('order.typeLabel')}
            description={tCheckout(`modes.${values.checkoutMode}.label`)}
          />
          <PaymentItem orderTotal={orderTotal} branchPaymentMethods={branchPaymentMethods} activeMethods={activeMethods} methodLabels={methodLabels} multiplePaymentsEnabled={multiplePaymentsEnabled} methodsStatus={methodsStatus} mpOffline={mpOffline} />
          {(methodsStatus === 'error' || methodsStatus === 'offline') && (
            <Item
              role="alert"
              size="sm"
              variant={methodsStatus === 'error' ? 'destructive' : 'info'}
              hover="none"
              padding="sm"
              rounded="control"
              className="px-1.5"
              icon={methodsStatus === 'error' ? <AlertTriangle size={16} /> : <Info size={16} />}
              iconVariant={methodsStatus === 'error' ? 'destructive' : 'info'}
              layout="horizontal"
              label={methodsStatus === 'error' ? tPay('checkout.methodsError') : tPay('checkout.methodsOffline')}
              labelSize="sm"
              descriptionClassName="whitespace-normal overflow-visible"
              suffix={
                <Button type="button" variant="outline" size="sm" onClick={onRetryMethods}>
                  {tPay('checkout.methodsRetry')}
                </Button>
              }
            />
          )}
          {(() => {
            const method = values.payments[0]?.method
            if (method !== 'TRANSFER' && method !== 'MERCADOPAGO') return null
            const data = posPaymentMethods?.find(m => m.method === method)
            if (!data) return null
            // For MERCADOPAGO: hide the inline info row when alias is set — it shows in the tab below —
            // or when MP isn't connected: the row's own card below shows the manual data
            if (method === 'MERCADOPAGO' && (data.aliasMp?.trim() || !isMpConnected)) return null
            const primaryLabel = method === 'TRANSFER' ? data.alias : data.aliasMp
            const primaryValue = primaryLabel
            const hasDetails = method === 'TRANSFER'
              ? !!(data.cbu || data.bank || data.accountHolder)
              : !!data.paymentLink
            if (!primaryValue && !hasDetails) return null
            return (
              <div className="flex items-center gap-1.5 px-1.5 py-0.5 text-xs text-muted-foreground">
                <Info size={12} className="shrink-0" />
                {primaryValue && (
                  <>
                    <Text as="span" size="inherit" mono tone="inherit" truncate>{primaryValue}</Text>
                    <CopyButton value={primaryValue} size="sm" />
                  </>
                )}
                {hasDetails && (
                  <PopoverDrawer
                    title={tCheckout('viewCollectionData')}
                    description={tCheckout('viewCollectionDataHelp')}
                    side="top"
                    align="end"
                    contentClassName="w-72"
                    trigger={
                      <Button variant="link" size="xs" className="ml-auto h-auto p-0 text-muted-foreground!">
                        {tCheckout('viewCollectionData')}
                      </Button>
                    }
                  >
                    <PaymentCollectionCard
                      method={method}
                      data={data}
                      isVisible={true}
                      amount={orderTotal}
                      posConfig={{
                        showCard: data?.posShowCollectionCard ?? true,
                        showShareButtons: data?.posShowShareButtons ?? true,
                        showQr: data?.posShowQr ?? true,
                      }}
                    />
                  </PopoverDrawer>
                )}
              </div>
            )
          })()}
          <Item
            size="sm"
            variant="plain"
            className='py-1 px-1.5'
            hover="none"
            padding="sm"
            rounded="control"
            icon={<DollarSign size={16} />}
            iconVariant='primary'
            layout="horizontal"
            label={tCheckout('total')}
            suffix={
              <Typography className={cn('font-semibold text-sm', totalColor)}>
                {formatCurrency(collectTotal)}
              </Typography>
            }
          />
          {surchargeTotal > 0 && (
            <Text size="xs" className="px-1.5">
              {tCheckout('surchargeIncluded', { amount: formatCurrency(surchargeTotal) })}
            </Text>
          )}
        </div>

      </div>

      <div className='border-b pb-4 md:pb-6 flex flex-col gap-4'>
        <div className='flex justify-between items-end'>
          <div className='flex items-end justify-center md:justify-start'>
            <Typography variant="h1" as="p" className={cn('leading-none', totalColor)}>
              {formatCurrency(collectTotal)}
            </Typography>
          </div>
          <WithShortcut letter="M">
            <DropDrawer open={modeOpen} onOpenChange={setModeOpen}>
              <DropDrawerTrigger asChild>
                <Button
                  startIcon={<CurrentModeIcon />}
                  endIcon={<ChevronDown />}
                  variant="outline"
                  size="sm"
                >
                  {tCheckout(`modes.${values.checkoutMode}.label`)}
                </Button>
              </DropDrawerTrigger>
              <DropDrawerContent title={tCheckout('order.modeLabel')} description={tCheckout('order.modeHelp')}>
                <div className="flex flex-col gap-2 px-3 pb-1 md:gap-0 md:px-0 md:pb-0">
                {availableModes.map((mode, index) => {
                  const Icon = CHECKOUT_MODE_ICONS[mode]
                  const isActive = values.checkoutMode === mode
                  return (
                    <DropDrawerItem
                      key={mode}
                      onSelect={() => setValues({ checkoutMode: mode })}
                      asChild
                    >
                      <Item
                        icon={<Icon />}
                        hover="primary"
                        showStatusDot={isActive}
                        variant={isActive ? 'primary' : 'ghost'}
                        size="sm"
                        className={cn(isActive ? 'text-foreground' : 'text-muted-foreground')}
                        label={tCheckout(`modes.${mode}.label`)}
                        description={tCheckout(`modes.${mode}.description`)}
                        suffix={<InlineShortcut keys={[`Alt+${index + 1}`]} />}
                      />
                    </DropDrawerItem>
                  )
                })}
                </div>
              </DropDrawerContent>
            </DropDrawer>
          </WithShortcut>
        </div>
        <BalanceBar
          allocatedTotal={allocatedTotal}
          orderTotal={collectTotal}
          modeAllowsPartial={modeAllowsPartial}
          modeRequiresPayment={modeRequiresPayment}
          t={tPay}
        />
      </div>

      {modeRequiresPayment && (
        <Collapsible open={paymentOpen} onOpenChange={setPaymentOpen}>
          <CollapsibleTrigger className="flex w-full items-center justify-between py-2 text-xs font-medium uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors font-mono">
            <span>{tPay('checkout.paymentSectionTitle')}</span>
            <div className="flex items-center gap-2">
              <InlineShortcut keys={['C']} />
              <ChevronDown className={cn('size-4 transition-transform', paymentOpen && 'rotate-180')} />
            </div>
          </CollapsibleTrigger>
          <CollapsibleContent className="flex flex-col gap-3 pt-2">
            {activeMethods.length === 0 ? (
              <SelectField
                hideLabel
                label={tPay('checkout.paymentSectionTitle')}
                value=""
                options={[]}
                placeholder={methodsStatus === 'error' ? tPay('checkout.methodsError') : tPay('checkout.noPaymentMethodsConfigured')}
                disabled
              />
            ) : (
              <>
                {values.payments.map((row, idx) => {
                  const isLastRow = idx === values.payments.length - 1
                  const isHighlighted = focusedRowId === row.id
                  return (
                  <Fragment key={row.id}>
                  <div
                    data-payment-row={row.id}
                    onFocusCapture={() => setFocusedRowId(row.id)}
                    onBlurCapture={(e) => {
                      if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                        setFocusedRowId(null)
                      }
                    }}
                    className={cn(
                      'grid items-center gap-2 border-2 p-1.5 transition-colors',
                      FIELD_RADIUS_CLASSNAME,
                      values.payments.length > 1 ? 'grid-cols-[1fr_1fr_auto] md:grid-cols-[1fr_auto_auto]' : 'grid-cols-2',
                      isHighlighted ? 'border-primary' : 'border-border/50'
                    )}
                  >
                    <SelectField
                      hideLabel
                      label={tPay('checkout.paymentSectionTitle')}
                      // By key: each custom "Otro" method is its own choice
                      value={paymentMethodKey(row)}
                      onChange={(value) => updatePaymentRow(row.id, { key: value })}
                      options={activeMethods.map((m) => ({ value: m, label: methodLabels[m] }))}
                    />
                    <NumberField
                      value={parseFloat(row.amount) || null}
                      controlledOnChange={(val) =>
                        updatePaymentRow(row.id, { amount: (val ?? 0).toFixed(2) })
                      }
                      min={0}
                      step={1}
                      hideLabel
                      label={tPay('checkout.paymentAmount')}
                      onFocus={(e) => {
                        e.target.select()
                        setFocusedAmountRowId(row.id)
                      }}
                      onBlur={() => setFocusedAmountRowId(null)}
                    />
                    {(rowSurcharges[idx] ?? 0) > 0 && (
                      <Text size="xs" className="col-span-full px-1">
                        {tCheckout('rowSurcharge', { amount: formatCurrency(rowSurcharges[idx]) })}
                      </Text>
                    )}
                    {values.payments.length > 1 && (
                      <Button
                        type="button"
                        variant="destructive"
                        size="icon-lg"
                        onClick={() => removePaymentRow(row.id)}
                        aria-label={tPay('checkout.removePayment')}
                        shortcutKey={isLastRow ? '-' : undefined}
                      >
                        <Trash2 />
                      </Button>
                    )}
                  </div>
                  {row.method === 'MERCADOPAGO' && storeId && (() => {
                    const mpData = posPaymentMethods?.find(m => m.method === 'MERCADOPAGO')
                    const hasMpAlias = !!(mpData?.aliasMp?.trim())
                    const mpPosConfig = {
                      showCard: mpData?.posShowCollectionCard ?? true,
                      showShareButtons: mpData?.posShowShareButtons ?? true,
                      showQr: mpData?.posShowQr ?? true,
                    }
                    if (!isMpConnected) {
                      // Manual Mercado Pago (M21): uploaded QR, MP alias and link, no tabs.
                      // The payment isn't verified — the cashier confirms it arrived.
                      return (
                        <div className="flex flex-col gap-1.5" data-testid="mp-manual-collection">
                          <PaymentCollectionCard
                            method="MERCADOPAGO"
                            data={mpData}
                            isVisible={true}
                            amount={parseFloat(row.amount) || undefined}
                            posConfig={mpPosConfig}
                          />
                          <Text size="caption">{tMpQr('notConnectedHint')}</Text>
                        </div>
                      )
                    }
                    if (!hasMpAlias || !mpData) {
                      return <MpDynamicQrBlock storeId={storeId} amount={parseFloat(row.amount) || 0} onClearCart={onClearCart} onQrPaid={onMpQrPaid} offlineNotice={mpOfflineNotice} />
                    }
                    return (
                      <div className="flex flex-col gap-2">
                        {/* Tab switcher */}
                        <ToggleGroup
                          size="sm"
                          aria-label={tMpQr('tabsLabel')}
                          fullWidth="always"
                          options={[
                            {
                              value: 'qr',
                              label: (
                                <>
                                  {tMpQr('tabQr')}
                                  {mpFeeRate != null && mpFeeRate > 0 && (
                                    <span className="font-normal opacity-70">+{Math.round(mpFeeRate * 100)}%</span>
                                  )}
                                </>
                              ),
                            },
                            { value: 'transfer', label: tMpQr('tabAlias') },
                          ]}
                          value={mpPaymentMode}
                          onValueChange={setMpPaymentMode}
                        />
                        {/* Tab content */}
                        {mpPaymentMode === 'qr' ? (
                          <MpDynamicQrBlock storeId={storeId} amount={parseFloat(row.amount) || 0} onClearCart={onClearCart} onQrPaid={onMpQrPaid} offlineNotice={mpOfflineNotice} />
                        ) : (
                          <div className={cn('flex flex-col gap-2 border border-border/60 bg-background p-3', FIELD_RADIUS_CLASSNAME)}>
                            <Text size="caption">{tMpQr('aliasLabel')}</Text>
                            <div className="flex items-center gap-1.5">
                              <Text as="span" size="xs" mono tone="inherit">{mpData.aliasMp}</Text>
                              <CopyButton value={mpData.aliasMp!} size="sm" />
                            </div>
                            {mpData.paymentLink && (
                              <a
                                href={mpData.paymentLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-xs text-primary underline underline-offset-2"
                              >
                                {tMpQr('paymentLinkLabel')}
                              </a>
                            )}
                            {mpPosConfig.showQr && mpData.qrImageUrl && (
                              <img
                                src={mpData.qrImageUrl}
                                alt="QR MercadoPago"
                                className="max-w-[160px] max-h-[160px] self-center object-contain"
                                data-testid="mp-alias-tab-qr"
                              />
                            )}
                            <Text size="caption">{tMpQr('noCommissionNote')}</Text>
                            {row.mpPaymentId ? (
                              <Text size="caption" tone="success" weight="medium">{tMpQr('transferMatched')}</Text>
                            ) : (
                              <>
                                <div className="my-1 border-t border-dashed border-border/60" />
                                <MpTransferCandidatesList
                                  storeId={storeId}
                                  onSelect={(candidate) =>
                                    updatePaymentRow(row.id, {
                                      amount: candidate.amount.toFixed(2),
                                      mpPaymentId: candidate.mpPaymentId,
                                    })
                                  }
                                />
                                <Text size="caption">{tMpQr('transferUnverifiedHint')}</Text>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    )
                  })()}
                  </Fragment>
                  )
                })}

                <div className="flex items-center justify-between min-h-[28px]">
                  <div className="flex items-center gap-2">
                    {focusedAmountRowId && (
                      <>
                        {values.payments.length > 1 && (
                          <ShortcutHint keys={['↑', '↓']} label="fila" />
                        )}
                        <ShortcutHint keys={['←']} label="método" />
                        <ShortcutHint keys={['↵', 'Esc']} label="salir" separator="/" force />
                      </>
                    )}
                    {focusedRowId && !focusedAmountRowId && (
                      <>
                        {values.payments.length > 1 && (
                          <ShortcutHint keys={['↑', '↓']} label="fila" />
                        )}
                        <ShortcutHint keys={['→']} label="monto" />
                        <ShortcutHint keys={['Esc']} label="salir" />
                      </>
                    )}
                  </div>
                  {multiplePaymentsEnabled && (
                    <Button
                      type="button"
                      onClick={addPaymentRow}
                      startIcon={<Plus />}
                      variant="outline"
                      size="sm"
                      className="ml-auto"
                    >
                      {tPay('checkout.addPayment')}
                      <InlineShortcut keys={['+']} />
                    </Button>
                  )}
                </div>
              </>
            )}
          </CollapsibleContent>
        </Collapsible>
      )}

    </div>
  )
}
