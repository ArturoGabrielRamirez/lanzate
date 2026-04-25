"use client"

import { ArrowLeftRight, Banknote, CreditCard, HelpCircle, Layers, Plus, Trash2, UserRound, Wallet } from 'lucide-react'
import { nanoid } from 'nanoid'
import { useTranslations } from 'next-intl'
import { useCallback, useMemo, useState } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'

import { Button } from '@/features/global/components/button/button'
import { NumberField } from '@/features/global/components/form'
import { ShortcutHint } from '@/features/global/components/keyboard-shortcuts/shortcut-hint'
import { Item } from '@/features/global/components/item/item'
import { useIsMobile } from '@/features/global/hooks/use-mobile'
import { BalanceBar } from '@/features/sales/components/checkout-form/balance-bar'
import { SummaryEditButton } from '@/features/sales/components/checkout-form/item-suffixes/summary-edit-button'
import { usePosCheckoutContext } from '@/features/sales/components/checkout-form/pos-checkout-provider'
import {
  MODES_ALLOW_PARTIAL,
  MODES_WITHOUT_PAYMENT,
} from '@/features/sales/constants/checkout-form'
import type { CheckoutPaymentMethod, CheckoutPaymentRow } from '@/features/sales/types/checkout-form.types'
import type { PaymentItemProps } from '@/features/sales/types/components'
import { resolveMethodLabels, resolvePaymentMethods } from '@/features/sales/utils/resolve-payment-methods'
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


const PAYMENT_METHOD_ICONS: Record<CheckoutPaymentMethod, React.ElementType> = {
  CASH: Banknote,
  CARD: CreditCard,
  TRANSFER: ArrowLeftRight,
  MERCADOPAGO: Wallet,
  OTHER: HelpCircle,
  ACCOUNT: UserRound,
}

export function PaymentItem({ cartTotal, branchPaymentMethods }: PaymentItemProps) {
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

  const allocatedTotal = useMemo(
    () =>
      values.payments.reduce((sum, row) => {
        const val = parseFloat(row.amount)
        return sum + (isNaN(val) ? 0 : val)
      }, 0),
    [values.payments]
  )

  const remaining = cartTotal - allocatedTotal

  // Resolve active payment methods — falls back to all 6 if branch is unconfigured
  const activeMethods = useMemo(
    () => resolvePaymentMethods(branchPaymentMethods),
    [branchPaymentMethods]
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

  const PaymentIcon = isMultiPago
    ? Layers
    : PAYMENT_METHOD_ICONS[values.payments[0]?.method ?? 'CASH']

  const suffixLabel = !modeRequiresPayment
    ? 'Sin cobro'
    : isMultiPago
    ? `${values.payments.length} métodos`
    : values.payments.length === 1
    ? (methodLabels[values.payments[0].method] ?? values.payments[0].method)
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
      label="Pago"
      description={suffixLabel}
      interactive={isMobile}
      onClick={isMobile ? () => setOpen(true) : undefined}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      suffix={
        (hovered || open || isMobile) ? (
          <DropDrawer open={open} onOpenChange={setOpen}>
            <DropDrawerTrigger asChild>
              <SummaryEditButton />
            </DropDrawerTrigger>

              {/* Single payment mode — method list */}
              {!isMultiPago ? (
                <DropDrawerContent onCloseAutoFocus={(e) => e.preventDefault()}>
                  {activeMethods.map((method) => {
                    const isActive = values.payments.length === 1 && values.payments[0].method === method
                    const MethodIcon = PAYMENT_METHOD_ICONS[method] ?? HelpCircle
                    return (
                      <DropDrawerItem
                        key={method}
                        onSelect={() => {
                          if (values.payments.length === 1) {
                            updatePaymentRow(values.payments[0].id, { method })
                          } else {
                            setValues({
                              payments: [{ id: nanoid(), method, amount: cartTotal.toFixed(2) }],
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
                  <DropDrawerSeparator />
                  <DropDrawerItem
                    onSelect={() => {
                      addPaymentRow()
                    }}
                    asChild
                  >
                    <Item
                      icon={<Plus size={14} />}
                      hover="primary"
                      variant="ghost"
                      size="sm"
                      className="text-muted-foreground"
                      label="Multi-pago"
                    />
                  </DropDrawerItem>
                </DropDrawerContent>
              ) : (
                /* Multi-pago mode — rows with amounts */
                <DropDrawerContent
                  onCloseAutoFocus={(e) => e.preventDefault()}
                  onInteractOutside={(e) => {
                    // Allow interacting with inputs inside without closing
                    const target = e.target as HTMLElement
                    if (target?.closest('[data-slot="drop-drawer-content"]')) {
                      e.preventDefault()
                    }
                  }}
                >
                  <div className="flex flex-col gap-3">
                    <BalanceBar
                      allocatedTotal={allocatedTotal}
                      cartTotal={cartTotal}
                      modeAllowsPartial={modeAllowsPartial}
                      modeRequiresPayment={modeRequiresPayment}
                      t={tPay}
                    />
                    {values.payments.map((row) => (
                      <div key={row.id} className="grid grid-cols-[1fr_1fr_auto] items-center gap-2">
                        <Select
                          value={row.method}
                          onValueChange={(value) =>
                            updatePaymentRow(row.id, { method: value as CheckoutPaymentMethod })
                          }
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
                          aria-label="Eliminar pago"
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    ))}
                    <div className="flex gap-2">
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
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setValues({
                            payments: [
                              {
                                id: nanoid(),
                                method: values.payments[0]?.method ?? 'CASH',
                                amount: cartTotal.toFixed(2),
                              },
                            ],
                          })
                        }}
                      >
                        Un solo método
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
