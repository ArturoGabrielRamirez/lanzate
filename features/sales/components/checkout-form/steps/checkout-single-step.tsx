"use client"

import {
  ChevronDown,
  DollarSign,
  Plus,
  Trash2,
} from 'lucide-react'
import { nanoid } from 'nanoid'
import { useTranslations } from 'next-intl'
import { useCallback, useEffect, useMemo, useRef, useTransition } from 'react'
import { useState } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'

import { Button } from '@/features/global/components/button/button'
import { InputField, NumberField } from '@/features/global/components/form'
import { Item } from '@/features/global/components/item/item'
import { Typography } from '@/features/global/components/typography/typography/typography'
import { BalanceBar } from '@/features/sales/components/checkout-form/balance-bar'
import { BranchItem } from '@/features/sales/components/checkout-form/item-suffixes/branch-item'
import { CustomerItem } from '@/features/sales/components/checkout-form/item-suffixes/customer-item'
import { DateItem } from '@/features/sales/components/checkout-form/item-suffixes/date-item'
import { ModalityItem } from '@/features/sales/components/checkout-form/item-suffixes/modality-item'
import { NotesItem } from '@/features/sales/components/checkout-form/item-suffixes/notes-item'
import { PaymentItem } from '@/features/sales/components/checkout-form/item-suffixes/payment-item'
import { usePosCheckoutContext } from '@/features/sales/components/checkout-form/pos-checkout-provider'
import {
  ALL_CHECKOUT_MODES,
  MODES_ALLOW_PARTIAL,
  MODES_WITHOUT_PAYMENT,
} from '@/features/sales/constants/checkout-form'
import { CHECKOUT_MODE_ICONS } from '@/features/sales/constants/checkout-mode-icons.constants'
import type { CheckoutPaymentMethod, CheckoutPaymentRow, CheckoutSingleStepProps } from '@/features/sales/types/checkout-form.types'
import type { PosBranch } from '@/features/sales/types/pos.types'
import { resolveMethodLabels, resolvePaymentMethods } from '@/features/sales/utils/resolve-payment-methods'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/features/shadcn/components/ui/collapsible'
import {
  DropDrawer,
  DropDrawerContent,
  DropDrawerItem,
  DropDrawerTrigger,
} from '@/features/shadcn/components/ui/dropdrawer'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/features/shadcn/components/ui/select'
import { cn } from '@/features/shadcn/utils/cn'
import { getStoreBranchesAction } from '@/features/stores/actions/get-store-branches.action'


export function CheckoutSingleStep({ cartTotal, shippingTotal, storeId, showDeliveryError, branchPaymentMethods, checkoutSettings }: CheckoutSingleStepProps) {
  const tPay = useTranslations('store.sales.pos')
  const tCheckout = useTranslations('store.sales.pos.checkout')
  const { values, setValues } = usePosCheckoutContext()
  const [branches, setBranches] = useState<PosBranch[]>([])
  const [, startBranchTransition] = useTransition()

  // payLaterEnabled: DB default = true → optimistic while loading (show UNPAID)
  const payLaterEnabled = checkoutSettings?.payLaterEnabled !== false
  // multiplePaymentsEnabled: DB default = false → pessimistic while loading (hide button)
  const multiplePaymentsEnabled = checkoutSettings?.multiplePaymentsEnabled === true
  const availableModes = payLaterEnabled
    ? ALL_CHECKOUT_MODES
    : ALL_CHECKOUT_MODES.filter((m) => m !== 'UNPAID')

  useEffect(() => {
    if (!storeId) return
    startBranchTransition(async () => {
      const result = await getStoreBranchesAction(storeId)
      if (!result.hasError && result.payload) {
        setBranches(
          result.payload.map((b) => ({
            id: b.id,
            name: b.name,
            isMain: b.isMain,
            supportsDelivery: b.supportsDelivery,
            supportsPickup: b.supportsPickup,
          }))
        )
      }
    })
  }, [storeId])

  const CurrentModeIcon = CHECKOUT_MODE_ICONS[values.checkoutMode]

  const modeRequiresPayment = !MODES_WITHOUT_PAYMENT.includes(
    values.checkoutMode as (typeof MODES_WITHOUT_PAYMENT)[number]
  )
  const modeAllowsPartial = MODES_ALLOW_PARTIAL.includes(
    values.checkoutMode as (typeof MODES_ALLOW_PARTIAL)[number]
  )

  const allocatedTotal = useMemo(
    () => values.payments.reduce((sum, row) => {
      const val = parseFloat(row.amount)
      return sum + (isNaN(val) ? 0 : val)
    }, 0),
    [values.payments]
  )

  const orderTotal = cartTotal + (shippingTotal ?? 0)
  const remaining = orderTotal - allocatedTotal

  const isBalanced = Math.abs(allocatedTotal - orderTotal) < 0.01
  const isOver = allocatedTotal > orderTotal + 0.01

  const totalColor = !modeRequiresPayment
    ? 'text-primary'
    : isOver
      ? 'text-destructive'
      : isBalanced
        ? 'text-emerald-600 dark:text-emerald-400'
        : modeAllowsPartial
          ? 'text-amber-600 dark:text-amber-400'
          : 'text-destructive'

  const addPaymentRow = useCallback(() => {
    const newId = nanoid()
    justAddedRowIdRef.current = newId
    setValues({
      payments: [
        ...values.payments,
        { id: newId, method: 'CASH', amount: Math.max(0, remaining).toFixed(2) },
      ],
    })
  }, [values.payments, remaining, setValues])

  // Alt+Enter — add a new payment row (only when payment section is visible and multiple payments are enabled)
  useHotkeys(
    'alt+enter',
    (e) => { e.preventDefault(); addPaymentRow() },
    { enableOnFormTags: true, enabled: modeRequiresPayment && multiplePaymentsEnabled },
    [addPaymentRow, modeRequiresPayment, multiplePaymentsEnabled]
  )

  const removePaymentRow = useCallback(
    (id: string) => setValues({ payments: values.payments.filter((r) => r.id !== id) }),
    [values.payments, setValues]
  )

  const updatePaymentRow = useCallback(
    (id: string, patch: Partial<Omit<CheckoutPaymentRow, 'id'>>) =>
      setValues({ payments: values.payments.map((r) => (r.id === id ? { ...r, ...patch } : r)) }),
    [values.payments, setValues]
  )

  // Resolve active payment methods — falls back to all 6 if branch is unconfigured
  const activeMethods = useMemo(
    () => resolvePaymentMethods(branchPaymentMethods, checkoutSettings?.fiadoEnabled),
    [branchPaymentMethods, checkoutSettings?.fiadoEnabled]
  )

  // Build label map, preferring custom branch labels over i18n defaults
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
    // defaultLabels reference is stable within a render — tPay changes rarely
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeMethods, branchPaymentMethods]
  )

  // Auto-initialize first payment row when mode requires payment and list is empty
  useEffect(() => {
    if (!modeRequiresPayment || values.payments.length > 0 || activeMethods.length === 0) return
    setValues({
      payments: [{ id: nanoid(), method: activeMethods[0], amount: orderTotal.toFixed(2) }],
    })
  }, [modeRequiresPayment, activeMethods, cartTotal, values.payments.length, setValues])

  const isDelivery = values.fulfillmentType === 'DELIVERY'
  const addr = values.deliveryAddress

  const handleAddrChange = useCallback(
    (field: keyof typeof values.deliveryAddress, value: string) => {
      setValues({ deliveryAddress: { ...values.deliveryAddress, [field]: value } })
    },
    [values, setValues]
  )

  const [paymentOpen, setPaymentOpen] = useState(true)
  const [addressOpen, setAddressOpen] = useState(true)
  const justAddedRowIdRef = useRef<string | null>(null)

  useEffect(() => {
    const id = justAddedRowIdRef.current
    if (!id) return
    justAddedRowIdRef.current = null
    const el = document.querySelector<HTMLInputElement>(`[data-payment-row="${id}"] input`)
    el?.focus()
    el?.select()
  }, [values.payments.length])

  return (
    <div className="p-3 md:px-6 md:py-6 overflow-y-auto max-h-[62vh] flex flex-col gap-2">

      <div className="grid grid-cols-2 lg:grid-cols-[1fr_auto_1fr] gap-6 border-b pb-4 md:pb-6">

        {/* Left col: Modalidad · Sucursal · Fecha · Cliente */}
        <div>
          <ModalityItem />
          <BranchItem branches={branches} />
          <DateItem />
          <CustomerItem />
        </div>

        {/* Divider */}
        <div className="h-full grow w-0.5 bg-border hidden md:block" />

        {/* Right col: Notas · Tipo de orden (disabled) · Pago · Total (disabled) */}
        <div>
          <NotesItem />
          <Item
            size="sm"
            variant="ghost"
            className='py-1 px-1.5'
            hover="none"
            padding="sm"
            rounded="md"
            icon={<CurrentModeIcon size={16} />}
            iconVariant='primary'
            layout="horizontal"
            label="Tipo de orden"
            description={tCheckout(`modes.${values.checkoutMode}.label`)}
          />
          <PaymentItem cartTotal={cartTotal} activeMethods={activeMethods} methodLabels={methodLabels} multiplePaymentsEnabled={multiplePaymentsEnabled} isLoadingMethods={branchPaymentMethods === null} />
          <Item
            size="sm"
            variant="ghost"
            className='py-1 px-1.5'
            hover="none"
            padding="sm"
            rounded="md"
            icon={<DollarSign size={16} />}
            iconVariant='primary'
            layout="horizontal"
            label="Total"
            suffix={
              <Typography className={cn('font-semibold text-sm', totalColor)}>
                ${orderTotal.toFixed(2)}
              </Typography>
            }
          />
        </div>

      </div>

      <div className='border-b pb-4 md:pb-6 flex flex-col gap-4'>
        <div className='flex justify-between items-end'>
          <div className='flex items-end justify-center md:justify-start'>
            <Typography variant="muted" className="mb-0.5 text-base">$</Typography>
            <Typography variant="h1" as="p" className={cn('leading-none', totalColor)}>
              {orderTotal.toFixed(2)}
            </Typography>
          </div>
          <DropDrawer>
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
            <DropDrawerContent>
              {availableModes.map((mode) => {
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
                    />
                  </DropDrawerItem>
                )
              })}
            </DropDrawerContent>
          </DropDrawer>
        </div>
        <BalanceBar
          allocatedTotal={allocatedTotal}
          cartTotal={cartTotal}
          shippingTotal={shippingTotal}
          modeAllowsPartial={modeAllowsPartial}
          modeRequiresPayment={modeRequiresPayment}
          t={tPay}
        />
      </div>

      {modeRequiresPayment && (
        <Collapsible open={paymentOpen} onOpenChange={setPaymentOpen}>
          <CollapsibleTrigger className="flex w-full items-center justify-between py-2 text-xs font-medium uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors">
            <span>{tPay('checkout.paymentSectionTitle')}</span>
            <ChevronDown className={cn('size-4 transition-transform', paymentOpen && 'rotate-180')} />
          </CollapsibleTrigger>
          <CollapsibleContent className="flex flex-col gap-3 pt-2">
            {activeMethods.length === 0 ? (
              <Select disabled>
                <SelectTrigger size="default" className="w-full rounded-md bg-input opacity-60">
                  <SelectValue placeholder={tPay('checkout.noPaymentMethodsConfigured')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__" disabled>
                    {tPay('checkout.noPaymentMethodsConfigured')}
                  </SelectItem>
                </SelectContent>
              </Select>
            ) : (
              <>
                {values.payments.map((row) => (
                  <div
                    key={row.id}
                    data-payment-row={row.id}
                    className={cn(
                      'grid items-center gap-2',
                      values.payments.length > 1 ? 'grid-cols-[1fr_1fr_auto] md:grid-cols-[1fr_auto_auto]' : 'grid-cols-2 md:grid-cols-2'
                    )}
                  >
                    <Select
                      value={row.method}
                      onValueChange={(value) =>
                        updatePaymentRow(row.id, { method: value as CheckoutPaymentMethod })
                      }
                    >
                      <SelectTrigger size="default" className="w-full rounded-md bg-input">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {activeMethods.map((m) => (
                          <SelectItem key={m} value={m}>
                            {methodLabels[m]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <NumberField
                      value={parseFloat(row.amount) || null}
                      controlledOnChange={(val) =>
                        updatePaymentRow(row.id, { amount: (val ?? 0).toFixed(2) })
                      }
                      min={0}
                      step={1}
                      hideLabel
                      label=""
                      className="rounded-md bg-input"
                      onFocus={(e) => e.target.select()}
                    />
                    {values.payments.length > 1 && (
                      <Button
                        type="button"
                        variant="destructive"
                        size="icon-lg"
                        onClick={() => removePaymentRow(row.id)}
                        aria-label={tPay('checkout.removePayment')}
                      >
                        <Trash2 />
                      </Button>
                    )}
                  </div>
                ))}
                {multiplePaymentsEnabled && (
                  <Button
                    type="button"
                    onClick={addPaymentRow}
                    startIcon={<Plus />}
                    variant="outline"
                  >
                    {tPay('checkout.addPayment')}
                  </Button>
                )}
              </>
            )}
          </CollapsibleContent>
        </Collapsible>
      )}

      {isDelivery && (
        <Collapsible open={addressOpen} onOpenChange={setAddressOpen}>
          <CollapsibleTrigger className="flex w-full items-center justify-between py-2 text-xs font-medium uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors">
            <span>{tCheckout('fulfillment.address.title')}</span>
            <ChevronDown className={cn('size-4 transition-transform', addressOpen && 'rotate-180')} />
          </CollapsibleTrigger>
          <CollapsibleContent className="flex flex-col gap-3 pt-2">

            <InputField
              label={tCheckout('fulfillment.address.street')}
              placeholder={tCheckout('fulfillment.address.streetPlaceholder')}
              value={addr.street}
              onChange={(e) => handleAddrChange('street', e.target.value)}
              isRequired
            />

            <div className="grid grid-cols-2 gap-3">
              <InputField
                label={tCheckout('fulfillment.address.city')}
                placeholder={tCheckout('fulfillment.address.cityPlaceholder')}
                value={addr.city}
                onChange={(e) => handleAddrChange('city', e.target.value)}
                isRequired
              />
              <InputField
                label={tCheckout('fulfillment.address.state')}
                placeholder={tCheckout('fulfillment.address.statePlaceholder')}
                value={addr.state}
                onChange={(e) => handleAddrChange('state', e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <InputField
                label={tCheckout('fulfillment.address.zipCode')}
                placeholder={tCheckout('fulfillment.address.zipCodePlaceholder')}
                value={addr.zipCode}
                onChange={(e) => handleAddrChange('zipCode', e.target.value)}
              />
              <InputField
                label={tCheckout('fulfillment.address.country')}
                placeholder={tCheckout('fulfillment.address.countryPlaceholder')}
                value={addr.country}
                onChange={(e) => handleAddrChange('country', e.target.value)}
                isRequired
              />
            </div>

            <InputField
              label={tCheckout('fulfillment.address.notes')}
              placeholder={tCheckout('fulfillment.address.notesPlaceholder')}
              value={addr.notes}
              onChange={(e) => handleAddrChange('notes', e.target.value)}
            />

            {showDeliveryError && (!addr.street.trim() || !addr.city.trim() || !addr.country.trim()) && (
              <p className="text-xs text-destructive">{tCheckout('fulfillment.address.required')}</p>
            )}

          </CollapsibleContent>
        </Collapsible>
      )}

    </div>
  )
}
