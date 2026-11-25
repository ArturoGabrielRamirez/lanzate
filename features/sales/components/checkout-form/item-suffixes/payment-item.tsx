"use client"

import { HelpCircle, Layers, Plus, Trash2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useCallback, useState } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'

import { Button } from '@/features/global/components/button/button'
import { NumberField } from '@/features/global/components/form'
import { Item } from '@/features/global/components/item/item'
import { ShortcutHint } from '@/features/global/components/keyboard-shortcuts/shortcut-hint'
import { useIsMobile } from '@/features/global/hooks/use-mobile'
import { BalanceBar } from '@/features/sales/components/checkout-form/balance-bar'
import { SummaryEditButton } from '@/features/sales/components/checkout-form/item-suffixes/summary-edit-button'
import { usePosCheckoutContext } from '@/features/sales/components/checkout-form/pos-checkout-provider'
import {
  MODES_ALLOW_PARTIAL,
  MODES_WITHOUT_PAYMENT,
  PAYMENT_METHOD_ICONS,
} from '@/features/sales/constants'
import { useSurchargedPaymentRows } from '@/features/sales/hooks/use-surcharged-payment-rows'
import type { PaymentItemProps } from '@/features/sales/types/components'
import { paymentMethodKey } from '@/features/sales/utils/payment-method-key'
import {
  DropDrawer,
  DropDrawerContent,
  DropDrawerItem,
  DropDrawerSeparator,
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


export function PaymentItem({ orderTotal, branchPaymentMethods, activeMethods, methodLabels, multiplePaymentsEnabled, isLoadingMethods }: PaymentItemProps) {
  const tPay = useTranslations('store.sales.pos')
  const { values, setValues } = usePosCheckoutContext()
  const isMobile = useIsMobile()
  const [hovered, setHovered] = useState(false)
  const [open, setOpen] = useState(false)

  useHotkeys('p', (e) => { e.preventDefault(); setOpen(true) }, { enableOnFormTags: false })

  const modeRequiresPayment = !MODES_WITHOUT_PAYMENT.includes(
    values.checkoutMode as (typeof MODES_WITHOUT_PAYMENT)[number]
  )
  const modeAllowsPartial = MODES_ALLOW_PARTIAL.includes(
    values.checkoutMode as (typeof MODES_ALLOW_PARTIAL)[number]
  )

  const isMultiPago = values.payments.length > 1

  // Same surcharge-aware rows as the checkout form (point 14)
  const { allocatedTotal, collectTotal, newPaymentRow, singlePaymentRow, updatePaymentRow } =
    useSurchargedPaymentRows({ orderTotal, branchPaymentMethods, modeRequiresPayment })

  const addPaymentRow = useCallback(() => {
    setValues({ payments: [...values.payments, newPaymentRow('CASH')] })
  }, [values.payments, newPaymentRow, setValues])

  const removePaymentRow = useCallback(
    (id: string) => {
      setValues({ payments: values.payments.filter((r) => r.id !== id) })
    },
    [values.payments, setValues]
  )

  const PaymentIcon = isMultiPago
    ? Layers
    : PAYMENT_METHOD_ICONS[values.payments[0]?.method ?? 'CASH']

  const suffixLabel = !modeRequiresPayment
    ? tPay('checkout.noCharge')
    : activeMethods.length === 0
    ? tPay('checkout.noPaymentMethodsConfigured')
    : isMultiPago
    ? `${values.payments.length} ${tPay('checkout.multiPayment')}`
    : values.payments.length === 1
    ? (methodLabels[paymentMethodKey(values.payments[0])] ?? values.payments[0].method)
    : '—'

  return (
    <Item
      size="sm"
      variant="ghost"
      hover="primary"
      padding="sm"
      rounded="md"
      className='py-1 px-1.5'
      icon={<PaymentIcon size={16} />}
      iconVariant='primary'
      layout="horizontal"
      label={tPay('checkout.paymentItemLabel')}
      description={suffixLabel}
      interactive={isMobile && activeMethods.length > 0}
      onClick={isMobile && activeMethods.length > 0 ? () => setOpen(true) : undefined}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      suffix={
        (hovered || open || isMobile) && activeMethods.length > 0 ? (
          <DropDrawer open={open} onOpenChange={setOpen}>
            <DropDrawerTrigger asChild>
              <SummaryEditButton />
            </DropDrawerTrigger>

              {/* Single payment mode — method list */}
              {!isMultiPago ? (
                <DropDrawerContent
                  title={tPay('checkout.paymentSectionTitle')}
                  description={tPay('checkout.paymentHelp')}
                  onCloseAutoFocus={(e) => e.preventDefault()}
                >
                  <div className="flex flex-col gap-2 px-3 pb-1 md:gap-0 md:px-0 md:pb-0">
                  {isLoadingMethods ? (
                    <Item
                      icon={<HelpCircle size={14} />}
                      iconVariant="ghost"
                      hover="none"
                      variant="ghost"
                      size="md"
                      className="text-muted-foreground animate-pulse"
                      label={tPay('checkout.loading')}
                    />
                  ) : activeMethods.map((method) => {
                    // By key: each custom "Otro" method is its own choice
                    const isActive = values.payments.length === 1 && paymentMethodKey(values.payments[0]) === method
                    const MethodIcon = PAYMENT_METHOD_ICONS[method as keyof typeof PAYMENT_METHOD_ICONS] ?? HelpCircle
                    return (
                      <DropDrawerItem
                        key={method}
                        onSelect={() => {
                          if (values.payments.length === 1) {
                            updatePaymentRow(values.payments[0].id, { key: method })
                          } else {
                            setValues({
                              payments: [singlePaymentRow(method)],
                            })
                          }
                          setOpen(false)
                        }}
                        asChild
                      >
                        <Item
                          icon={<MethodIcon size={14} />}
                          iconVariant={isActive ? 'primary' : 'ghost'}
                          hover="primary"
                          variant={isActive ? 'primary' : 'ghost'}
                          showStatusDot={isActive}
                          interactive
                          size="md"
                          className={cn(isActive ? 'text-foreground' : 'text-muted-foreground')}
                          label={methodLabels[method] ?? method}
                        />
                      </DropDrawerItem>
                    )
                  })}
                  {multiplePaymentsEnabled && !isLoadingMethods && activeMethods.length > 0 && (
                    <>
                      <DropDrawerSeparator />
                      <DropDrawerItem onSelect={() => { addPaymentRow() }} asChild>
                        <Item
                          icon={<Plus size={14} />}
                          hover="primary"
                          variant="ghost"
                          size="sm"
                          className="text-muted-foreground"
                          label={tPay('checkout.multiPayment')}
                        />
                      </DropDrawerItem>
                    </>
                  )}
                  </div>
                </DropDrawerContent>
              ) : (
                /* Multi-pago mode — rows with amounts */
                <DropDrawerContent
                  title={tPay('checkout.paymentSectionTitle')}
                  description={tPay('checkout.paymentHelp')}
                  onCloseAutoFocus={(e) => e.preventDefault()}
                  onInteractOutside={(e) => {
                    // Allow interacting with inputs inside without closing
                    const target = e.target as HTMLElement
                    if (target?.closest('[data-slot="drop-drawer-content"]')) {
                      e.preventDefault()
                    }
                  }}
                >
                  <div className="flex flex-col gap-3 px-4 md:px-1">
                    <BalanceBar
                      allocatedTotal={allocatedTotal}
                      orderTotal={collectTotal}
                      modeAllowsPartial={modeAllowsPartial}
                      modeRequiresPayment={modeRequiresPayment}
                      t={tPay}
                    />
                    {values.payments.map((row) => (
                      <div key={row.id} className="grid grid-cols-[1fr_1fr_auto] items-center gap-2">
                        <Select
                          value={paymentMethodKey(row)}
                          onValueChange={(value) => updatePaymentRow(row.id, { key: value })}
                        >
                          <SelectTrigger size="default" className="flex-1 w-full rounded-md">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {activeMethods.map((m) => (
                              <SelectItem key={m} value={m}>
                                {methodLabels[m] ?? m}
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
                          className="rounded-md w-24"
                        />
                        <Button
                          type="button"
                          variant="destructive"
                          size="icon-lg"
                          onClick={() => removePaymentRow(row.id)}
                          aria-label={tPay('checkout.removePayment')}
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    ))}
                    <div className="flex gap-2">
                      {multiplePaymentsEnabled && (
                        <Button
                          type="button"
                          onClick={addPaymentRow}
                          startIcon={<Plus />}
                          variant="outline"
                          size="sm"
                          className="flex-1"
                        >
                          {tPay('checkout.addPayment')}
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setValues({
                            payments: [singlePaymentRow(values.payments[0] ? paymentMethodKey(values.payments[0]) : 'CASH')],
                          })
                        }}
                      >
                        {tPay('checkout.singleMethod')}
                      </Button>
                    </div>
                  </div>
                </DropDrawerContent>
              )}
          </DropDrawer>
        ) : (
          <ShortcutHint keys={['P']} size="sm" />
        )
      }
    />
  )
}
