"use client"

import {
  ChevronDown,
  ChevronUp,
  MapPin,
  Package,
  Plus,
  Trash2,
  Truck,
} from 'lucide-react'
import { nanoid } from 'nanoid'
import { useTranslations } from 'next-intl'
import { useCallback, useEffect, useMemo, useState, useTransition } from 'react'

import { Button } from '@/features/global/components/button/button'
import { InputField, NumberField } from '@/features/global/components/form'
import { Item } from '@/features/global/components/item/item'
import { BalanceBar } from '@/features/sales/components/checkout-form/balance-bar'
import { usePosCheckoutContext } from '@/features/sales/components/checkout-form/pos-checkout-provider'
import {
  MODES_ALLOW_PARTIAL,
  MODES_WITHOUT_PAYMENT,
  PAYMENT_METHODS,
} from '@/features/sales/constants/checkout-form'
import type {
  CheckoutPaymentMethod,
  CheckoutPaymentRow,
  CheckoutSingleStepProps,
} from '@/features/sales/types/checkout-form.types'
import type { PosBranch } from '@/features/sales/types/pos.types'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/features/shadcn/components/ui/collapsible'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/features/shadcn/components/ui/select'
import { cn } from '@/features/shadcn/utils/cn'
import { getStoreBranchesAction } from '@/features/stores/actions/get-store-branches.action'


export function CheckoutSingleStep({
  cartTotal,
  storeId,
  showDeliveryError,
}: CheckoutSingleStepProps) {
  const tPay = useTranslations('sales.pos')
  const tCheckout = useTranslations('sales.pos.checkout')
  const { values, setValues } = usePosCheckoutContext()
  const [branches, setBranches] = useState<PosBranch[]>([])
  const [showCustomer, setShowCustomer] = useState(
    !!(values.customerName || values.customerEmail || values.customerPhone)
  )
  const [, startBranchTransition] = useTransition()

  const modeRequiresPayment = !MODES_WITHOUT_PAYMENT.includes(
    values.checkoutMode as (typeof MODES_WITHOUT_PAYMENT)[number]
  )
  const modeAllowsPartial = MODES_ALLOW_PARTIAL.includes(
    values.checkoutMode as (typeof MODES_ALLOW_PARTIAL)[number]
  )
  const showFulfillment = values.checkoutMode !== 'QUOTE'
  const isDelivery = values.fulfillmentType === 'DELIVERY'

  // Load branches
  useEffect(() => {
    if (!storeId) return
    startBranchTransition(async () => {
      const result = await getStoreBranchesAction(storeId)
      if (!result.hasError && result.payload) {
        setBranches(result.payload.map((b) => ({ id: b.id, name: b.name, isMain: b.isMain })))
      }
    })
  }, [storeId])

  // Initialize or clear payment rows when mode changes
  useEffect(() => {
    if (!modeRequiresPayment && values.payments.length > 0) {
      setValues({ payments: [] })
    } else if (modeRequiresPayment && values.payments.length === 0 && cartTotal > 0) {
      setValues({
        payments: [{ id: nanoid(), method: 'CASH', amount: cartTotal.toFixed(2) }],
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values.checkoutMode])

  const allocatedTotal = useMemo(
    () =>
      values.payments.reduce((sum, row) => {
        const val = parseFloat(row.amount)
        return sum + (isNaN(val) ? 0 : val)
      }, 0),
    [values.payments]
  )

  const remaining = cartTotal - allocatedTotal

  const addPaymentRow = useCallback(() => {
    setValues({
      payments: [
        ...values.payments,
        { id: nanoid(), method: 'CASH', amount: Math.max(0, remaining).toFixed(2) },
      ],
    })
  }, [values.payments, remaining, setValues])

  const removePaymentRow = useCallback(
    (id: string) => {
      setValues({ payments: values.payments.filter((r) => r.id !== id) })
    },
    [values.payments, setValues]
  )

  const updatePaymentRow = useCallback(
    (id: string, patch: Partial<Omit<CheckoutPaymentRow, 'id'>>) => {
      setValues({
        payments: values.payments.map((r) => (r.id === id ? { ...r, ...patch } : r)),
      })
    },
    [values.payments, setValues]
  )

  const handleAddrChange = useCallback(
    (field: keyof typeof values.deliveryAddress, value: string) => {
      setValues({ deliveryAddress: { ...values.deliveryAddress, [field]: value } })
    },
    [values.deliveryAddress, setValues]
  )

  const methodLabels: Record<CheckoutPaymentMethod, string> = {
    CASH: tPay('payment.cash'),
    CARD: tPay('payment.card'),
    TRANSFER: tPay('payment.transfer'),
    OTHER: tPay('payment.other'),
    ACCOUNT: tPay('payment.account'),
  }

  const showPickupBranchSelector = !isDelivery && branches.length > 1
  const addr = values.deliveryAddress

  return (
    <div className='px-6 py-6 overflow-y-auto max-h-[62vh]'>
      {/* ── PAGO ── */}
      <section className="flex flex-col gap-4 items-end">
        {/* <Title size='xs' className='opacity-50'>
          {tCheckout('steps.payment.label')}
        </Title> */}
        {/* <p className="uppercase tracking-widest text-xs text-muted-foreground">
        </p> */}

        {!modeRequiresPayment ? (
          <div className="space-y-3 grow self-stretch">
            <p className="text-xs text-muted-foreground">
              {tPay(`checkout.noPaymentRequired.${values.checkoutMode}`)}
            </p>
            {values.checkoutMode === 'QUOTE' && (
              <InputField
                label={tCheckout('order.quoteExpiry')}
                type="datetime-local"
                placeholder=""
                value={values.quoteExpiresAt}
                onChange={(e) => setValues({ quoteExpiresAt: e.target.value })}
              />
            )}
          </div>
        ) : (
          <>
            {values.payments.map((row) => (
              <div key={row.id} className={cn(
                "grid items-center gap-2 grow self-stretch grid-cols-[1fr_auto]",
                values.payments.length > 1 && 'grid-cols-[1fr_auto_auto]'
              )}>
                <Select
                  value={row.method}
                  onValueChange={(value) => updatePaymentRow(row.id, { method: value as CheckoutPaymentMethod })}
                >
                  <SelectTrigger size="default" className="flex-1 w-full rounded-md">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PAYMENT_METHODS.map((m) => (
                      <SelectItem key={m} value={m}>
                        {methodLabels[m as CheckoutPaymentMethod]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <NumberField
                  value={parseFloat(row.amount) || null}
                  controlledOnChange={(val) =>
                    updatePaymentRow(row.id, { amount: (val ?? 0).toFixed(2) })
                  }
                  min={0.00}
                  step={1}
                  hideLabel
                  label=""
                  className="rounded-md"
                />
                {values.payments.length > 1 && (
                  <Button
                    type="button"
                    variant="destructive"
                    size="icon-lg"
                    onClick={() => removePaymentRow(row.id)}
                    aria-label="Eliminar pago"
                  >
                    <Trash2 />
                  </Button>
                )}
              </div>
            ))}

            <Button
              type="button"
              onClick={addPaymentRow}
              startIcon={<Plus />}
              variant="outline"
            >
              {tPay('checkout.addPayment')}
            </Button>

            <BalanceBar
              allocatedTotal={allocatedTotal}
              cartTotal={cartTotal}
              modeAllowsPartial={modeAllowsPartial}
              modeRequiresPayment={modeRequiresPayment}
              t={tPay}
            />

          </>
        )}
      </section>

      {/* ── ENTREGA ── */}
      {showFulfillment && (
        <section className="space-y-3">
          {/* <p className="uppercase tracking-widest text-xs text-muted-foreground">
            {tCheckout('fulfillment.type')}
          </p> */}

          {/* RETIRO | ENVÍO segmented control */}
          <div className="flex gap-2">
            {(['PICKUP', 'DELIVERY'] as const).map((type) => {
              const Icon = type === 'PICKUP' ? Package : Truck
              const isActive = values.fulfillmentType === type
              return (
                <Item
                  key={type}
                  onClick={() => setValues({ fulfillmentType: type })}
                  selected={isActive}
                  icon={<Icon />}
                  label={type === 'PICKUP' ? tCheckout('fulfillment.pickup') : tCheckout('fulfillment.delivery')}
                  showStatusDot={isActive}
                  interactive
                />
              )
            })}
          </div>

          {/* Scheduled date */}
          <div className="space-y-1">
            <label className="uppercase tracking-widest text-xs text-muted-foreground">
              {tCheckout('fulfillment.scheduledFor')}{' '}
              <span className="normal-case tracking-normal text-muted-foreground/60">
                ({tCheckout('fulfillment.optional')})
              </span>
            </label>
            <input
              type="datetime-local"
              value={values.scheduledFor}
              onChange={(e) => setValues({ scheduledFor: e.target.value })}
              className="w-full bg-transparent border-b border-border focus:border-foreground outline-none text-sm text-foreground py-1.5 transition-colors"
            />
          </div>

          {/* Pickup branch */}
          {showPickupBranchSelector && (
            <div className="space-y-1">
              <label className="flex items-center gap-1 uppercase tracking-widest text-xs text-muted-foreground">
                <MapPin className="h-3 w-3" />
                {tCheckout('fulfillment.pickupBranch')}
              </label>
              <select
                value={values.pickupBranchId}
                onChange={(e) => setValues({ pickupBranchId: e.target.value })}
                className="w-full bg-transparent border-b border-border focus:border-foreground outline-none text-sm text-foreground py-1.5 transition-colors cursor-pointer"
              >
                <option value="">{tCheckout('fulfillment.sameBranch')}</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}{b.isMain ? ` (${tCheckout('fulfillment.main')})` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Delivery address */}
          {isDelivery && (
            <div className="space-y-3 pt-1">
              <p className="uppercase tracking-widest text-xs text-muted-foreground">
                {tCheckout('fulfillment.address.title')}
              </p>

              <div className="space-y-1">
                <label className={cn(
                  'uppercase tracking-widest text-xs',
                  showDeliveryError && !addr.street.trim() ? 'text-destructive' : 'text-muted-foreground'
                )}>
                  {tCheckout('fulfillment.address.street')}
                  <span className="ml-0.5">*</span>
                </label>
                <input
                  type="text"
                  placeholder={tCheckout('fulfillment.address.streetPlaceholder')}
                  value={addr.street}
                  onChange={(e) => handleAddrChange('street', e.target.value)}
                  className={cn(
                    'w-full bg-transparent border-b outline-none text-sm text-foreground py-1.5 placeholder:text-muted-foreground/50 transition-colors',
                    showDeliveryError && !addr.street.trim() ? 'border-destructive' : 'border-border focus:border-foreground'
                  )}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className={cn(
                    'uppercase tracking-widest text-xs',
                    showDeliveryError && !addr.city.trim() ? 'text-destructive' : 'text-muted-foreground'
                  )}>
                    {tCheckout('fulfillment.address.city')}
                    <span className="ml-0.5">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder={tCheckout('fulfillment.address.cityPlaceholder')}
                    value={addr.city}
                    onChange={(e) => handleAddrChange('city', e.target.value)}
                    className={cn(
                      'w-full bg-transparent border-b outline-none text-sm text-foreground py-1.5 placeholder:text-muted-foreground/50 transition-colors',
                      showDeliveryError && !addr.city.trim() ? 'border-destructive' : 'border-border focus:border-foreground'
                    )}
                  />
                </div>
                <div className="space-y-1">
                  <label className="uppercase tracking-widest text-xs text-muted-foreground">
                    {tCheckout('fulfillment.address.state')}
                  </label>
                  <input
                    type="text"
                    placeholder={tCheckout('fulfillment.address.statePlaceholder')}
                    value={addr.state}
                    onChange={(e) => handleAddrChange('state', e.target.value)}
                    className="w-full bg-transparent border-b border-border focus:border-foreground outline-none text-sm text-foreground py-1.5 placeholder:text-muted-foreground/50 transition-colors"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="uppercase tracking-widest text-xs text-muted-foreground">
                    {tCheckout('fulfillment.address.zipCode')}
                  </label>
                  <input
                    type="text"
                    placeholder={tCheckout('fulfillment.address.zipCodePlaceholder')}
                    value={addr.zipCode}
                    onChange={(e) => handleAddrChange('zipCode', e.target.value)}
                    className="w-full bg-transparent border-b border-border focus:border-foreground outline-none text-sm text-foreground py-1.5 placeholder:text-muted-foreground/50 transition-colors"
                  />
                </div>
                <div className="space-y-1">
                  <label className={cn(
                    'uppercase tracking-widest text-xs',
                    showDeliveryError && !addr.country.trim() ? 'text-destructive' : 'text-muted-foreground'
                  )}>
                    {tCheckout('fulfillment.address.country')}
                    <span className="ml-0.5">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder={tCheckout('fulfillment.address.countryPlaceholder')}
                    value={addr.country}
                    onChange={(e) => handleAddrChange('country', e.target.value)}
                    className={cn(
                      'w-full bg-transparent border-b outline-none text-sm text-foreground py-1.5 placeholder:text-muted-foreground/50 transition-colors',
                      showDeliveryError && !addr.country.trim() ? 'border-destructive' : 'border-border focus:border-foreground'
                    )}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="uppercase tracking-widest text-xs text-muted-foreground">
                  {tCheckout('fulfillment.address.notes')}
                </label>
                <input
                  type="text"
                  placeholder={tCheckout('fulfillment.address.notesPlaceholder')}
                  value={addr.notes}
                  onChange={(e) => handleAddrChange('notes', e.target.value)}
                  className="w-full bg-transparent border-b border-border focus:border-foreground outline-none text-sm text-foreground py-1.5 placeholder:text-muted-foreground/50 transition-colors"
                />
              </div>

              {showDeliveryError && (!addr.street.trim() || !addr.city.trim() || !addr.country.trim()) && (
                <p className="text-xs text-destructive">
                  [ERROR: {tCheckout('fulfillment.address.required') || 'DIRECCIÓN INCOMPLETA'}]
                </p>
              )}
            </div>
          )}
        </section>
      )}

      {/* ── DATOS ── */}
      <section>
        <Collapsible open={showCustomer} onOpenChange={setShowCustomer}>
          <CollapsibleTrigger className="flex w-full items-center justify-between uppercase tracking-widest text-xs text-muted-foreground hover:text-foreground transition-colors py-0.5">
            <span>{tCheckout('customer.title')}</span>
            {showCustomer ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </CollapsibleTrigger>

          <CollapsibleContent className="space-y-3 pt-3">
            <div className="grid grid-cols-2 gap-3">
              <InputField
                label={tCheckout('customer.name')}
                placeholder={tCheckout('customer.namePlaceholder')}
                value={values.customerName}
                onChange={(e) => setValues({ customerName: e.target.value })}
              />
              <InputField
                label={tCheckout('customer.phone')}
                type="tel"
                placeholder={tCheckout('customer.phonePlaceholder')}
                value={values.customerPhone}
                onChange={(e) => setValues({ customerPhone: e.target.value })}
              />
            </div>
            <InputField
              label={tCheckout('customer.email')}
              type="email"
              placeholder={tCheckout('customer.emailPlaceholder')}
              value={values.customerEmail}
              onChange={(e) => setValues({ customerEmail: e.target.value })}
            />
            <InputField
              label={tCheckout('order.notes')}
              as="textarea"
              rows={2}
              placeholder={tCheckout('order.notesPlaceholder')}
              value={values.notes}
              onChange={(e) => setValues({ notes: e.target.value })}
            />
          </CollapsibleContent>
        </Collapsible>
      </section>
    </div>
  )
}
