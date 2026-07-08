'use client'

/**
 * CheckoutForm
 *
 * Client component that renders the 4-section guest checkout form:
 *   1. Customer info (name, email, phone)
 *   2. Branch selector + fulfillment type (PICKUP / DELIVERY)
 *   3. Delivery address (shown only for DELIVERY)
 *   4. Payment method picker + order summary sidebar
 *
 * Uses react-hook-form + yup for client-side validation before any server call.
 * Non-MP flow: createGuestStorefrontOrderAction → redirect to tracking page.
 * MP flow: createGuestStorefrontOrderAction → orderId → MpBricksWidget.
 */

import { useEffect, useRef, useState, useTransition } from 'react'
import { useForm, type Resolver } from 'react-hook-form'
import { yupResolver } from '@hookform/resolvers/yup'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import * as yup from 'yup'

import { Button } from '@/features/shadcn/components/ui/button'
import { Card, CardContent } from '@/features/shadcn/components/ui/card'
import { Input } from '@/features/shadcn/components/ui/input'
import { Label } from '@/features/shadcn/components/ui/label'
import { Separator } from '@/features/shadcn/components/ui/separator'
import { Skeleton } from '@/features/shadcn/components/ui/skeleton'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/features/shadcn/components/ui/tooltip'
import { useCart } from '@/features/storefront/context/cart-context'
import { useStorefront } from '@/features/storefront/context/storefront-context'
import { createGuestStorefrontOrderAction } from '@/features/storefront/orders/actions/create-guest-storefront-order.action'
import { getStorefrontBranchesAction } from '@/features/storefront/orders/actions/get-storefront-branches.action'
import { getStorefrontPaymentMethodsAction } from '@/features/storefront/orders/actions/get-storefront-payment-methods.action'
import { CheckoutOrderSummary } from '@/features/storefront/components/checkout-order-summary'
import { MpBricksWidget } from '@/features/storefront/components/mp-bricks-widget'
import type { CheckoutFormProps } from '@/features/storefront/types/checkout.types'
import type { StorefrontBranch, StorefrontPaymentMethod } from '@/features/storefront/types/storefront-branches.types'

// ── Client-side form validation schema ────────────────────────────────────────
// Flat schema for react-hook-form; full nested schema used by the server action.

const checkoutUiSchema = yup.object({
  customerName: yup.string().max(255).required(),
  customerEmail: yup.string().email().required(),
  customerPhone: yup.string().max(50).optional(),
  branchId: yup.string().required(),
  fulfillmentType: yup.mixed<'PICKUP' | 'DELIVERY'>().oneOf(['PICKUP', 'DELIVERY']).required(),
  // Delivery address — required when fulfillmentType is DELIVERY
  street: yup.string().when('fulfillmentType', {
    is: 'DELIVERY',
    then: (s) => s.max(255).required(),
    otherwise: (s) => s.optional(),
  }),
  number: yup.string().when('fulfillmentType', {
    is: 'DELIVERY',
    then: (s) => s.max(50).required(),
    otherwise: (s) => s.optional(),
  }),
  floor: yup.string().max(100).optional(),
  barrio: yup.string().max(100).optional(),
  entreCalles: yup.string().max(255).optional(),
  city: yup.string().when('fulfillmentType', {
    is: 'DELIVERY',
    then: (s) => s.max(100).required(),
    otherwise: (s) => s.optional(),
  }),
  province: yup.string().when('fulfillmentType', {
    is: 'DELIVERY',
    then: (s) => s.max(100).required(),
    otherwise: (s) => s.optional(),
  }),
  postalCode: yup.string().when('fulfillmentType', {
    is: 'DELIVERY',
    then: (s) => s.max(20).required(),
    otherwise: (s) => s.optional(),
  }),
  deliveryNotes: yup.string().max(500).optional(),
})

type CheckoutUiValues = yup.InferType<typeof checkoutUiSchema>

export function CheckoutForm({ storeId, subdomain }: CheckoutFormProps) {
  const t = useTranslations('storefront.checkout')
  const router = useRouter()
  const { items, clearCart } = useCart()

  const [branches, setBranches] = useState<StorefrontBranch[]>([])
  const [paymentMethods, setPaymentMethods] = useState<StorefrontPaymentMethod[]>([])
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null)
  const [selectedFulfillmentType, setSelectedFulfillmentType] = useState<'PICKUP' | 'DELIVERY' | null>(null)
  const [selectedPaymentMethodId, setSelectedPaymentMethodId] = useState<string | null>(null)
  const [branchesLoading, setBranchesLoading] = useState(true)
  const [methodsLoading, setMethodsLoading] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  // MP flow: once order is created, show Bricks widget
  const [mpOrderId, setMpOrderId] = useState<string | null>(null)

  const [isPending, startTransition] = useTransition()

  // Idempotency: generate once per form mount
  const clientReferenceId = useRef<string>(crypto.randomUUID())

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CheckoutUiValues>({
    resolver: yupResolver(checkoutUiSchema) as unknown as Resolver<CheckoutUiValues>,
  })

  const watchedFulfillmentType = watch('fulfillmentType')

  // ── Fetch branches on mount using cart items ──────────────────────────────
  useEffect(() => {
    if (items.length === 0) {
      setBranchesLoading(false)
      return
    }

    setBranchesLoading(true)

    const cartItems = items.map((item) => ({ variantId: item.variantId, quantity: item.quantity }))

    getStorefrontBranchesAction({ storeId, cartItems }).then((result) => {
      setBranchesLoading(false)
      if (!result.hasError) {
        setBranches(result.payload ?? [])
        // Auto-select first enabled branch
        const firstEnabled = (result.payload ?? []).find((b) => !b.disabled)
        if (firstEnabled) {
          setSelectedBranchId(firstEnabled.branchId)
          setValue('branchId', firstEnabled.branchId)
          const defaultFulfillment = firstEnabled.fulfillmentTypes[0] ?? null
          if (defaultFulfillment) {
            setSelectedFulfillmentType(defaultFulfillment)
            setValue('fulfillmentType', defaultFulfillment)
          }
        }
      }
    })
  }, [storeId, items, setValue])

  // ── Fetch payment methods when branch changes ─────────────────────────────
  useEffect(() => {
    if (!selectedBranchId) return
    setMethodsLoading(true)
    setSelectedPaymentMethodId(null)

    getStorefrontPaymentMethodsAction({ branchId: selectedBranchId }).then((result) => {
      setMethodsLoading(false)
      if (!result.hasError) {
        setPaymentMethods(result.payload ?? [])
      }
    })
  }, [selectedBranchId])

  // ── Handle branch selection ────────────────────────────────────────────────
  function handleBranchSelect(branchId: string) {
    setSelectedBranchId(branchId)
    setValue('branchId', branchId)
    // Reset fulfillment type when branch changes
    setSelectedFulfillmentType(null)
    setValue('fulfillmentType', undefined as unknown as 'PICKUP' | 'DELIVERY')
  }

  // ── Handle fulfillment type selection ────────────────────────────────────
  function handleFulfillmentSelect(type: 'PICKUP' | 'DELIVERY') {
    setSelectedFulfillmentType(type)
    setValue('fulfillmentType', type)
  }

  // ── Form submission (non-MP methods) ────────────────────────────────────
  function onSubmit(values: CheckoutUiValues) {
    if (!selectedPaymentMethodId) return

    const selectedMethod = paymentMethods.find((m) => m.id === selectedPaymentMethodId)
    if (!selectedMethod) return

    // For MP: show Bricks widget instead of direct submission
    if (selectedMethod.type === 'MERCADOPAGO') {
      handleMpSubmit(values)
      return
    }

    startTransition(async () => {
      setSubmitError(null)

      const fulfillmentInput =
        values.fulfillmentType === 'DELIVERY'
          ? {
              type: 'DELIVERY' as const,
              address: {
                street: values.street ?? '',
                number: values.number ?? '',
                floor: values.floor,
                barrio: values.barrio,
                entreCalles: values.entreCalles,
                city: values.city ?? '',
                province: values.province ?? '',
                postalCode: values.postalCode ?? '',
                deliveryNotes: values.deliveryNotes,
              },
              deliveryNotes: values.deliveryNotes,
            }
          : { type: 'PICKUP' as const }

      const result = await createGuestStorefrontOrderAction({
        storeId,
        branchId: values.branchId,
        items: items.map((item) => ({
          variantId: item.variantId,
          productId: item.productId,
          quantity: item.quantity,
        })),
        fulfillment: fulfillmentInput,
        customerName: values.customerName,
        customerEmail: values.customerEmail,
        customerPhone: values.customerPhone,
        clientReferenceId: clientReferenceId.current,
      })

      if (result.hasError) {
        setSubmitError(result.message)
        return
      }

      clearCart()
      router.push(`/s/${subdomain}/orders/${result.payload!.orderId}`)
    })
  }

  // ── MP pre-submit: create order first, then show Bricks ───────────────
  function handleMpSubmit(values: CheckoutUiValues) {
    startTransition(async () => {
      setSubmitError(null)

      const fulfillmentInput =
        values.fulfillmentType === 'DELIVERY'
          ? {
              type: 'DELIVERY' as const,
              address: {
                street: values.street ?? '',
                number: values.number ?? '',
                floor: values.floor,
                barrio: values.barrio,
                entreCalles: values.entreCalles,
                city: values.city ?? '',
                province: values.province ?? '',
                postalCode: values.postalCode ?? '',
                deliveryNotes: values.deliveryNotes,
              },
              deliveryNotes: values.deliveryNotes,
            }
          : { type: 'PICKUP' as const }

      const result = await createGuestStorefrontOrderAction({
        storeId,
        branchId: values.branchId,
        items: items.map((item) => ({
          variantId: item.variantId,
          productId: item.productId,
          quantity: item.quantity,
        })),
        fulfillment: fulfillmentInput,
        customerName: values.customerName,
        customerEmail: values.customerEmail,
        customerPhone: values.customerPhone,
        clientReferenceId: clientReferenceId.current,
      })

      if (result.hasError) {
        setSubmitError(result.message)
        return
      }

      clearCart()
      // Switch to Bricks widget view
      setMpOrderId(result.payload!.orderId)
    })
  }

  // ── MP Bricks view ──────────────────────────────────────────────────────
  if (mpOrderId) {
    return (
      <div className="mx-auto max-w-lg">
        <h1 className="mb-6 text-2xl font-bold">{t('payment.title')}</h1>
        <MpBricksWidget orderId={mpOrderId} subdomain={subdomain} />
      </div>
    )
  }

  const selectedMethod = paymentMethods.find((m) => m.id === selectedPaymentMethodId) ?? null

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
      {/* ── Main form ─────────────────────────────────────────────────────── */}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
        <h1 className="text-2xl font-bold">{t('pageTitle')}</h1>

        {/* ── Section 1: Customer Info ──────────────────────────────────── */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold">{t('customerInfo.title')}</h2>

          <div className="space-y-2">
            <Label htmlFor="customerName">
              {t('customerInfo.name')} <span className="text-destructive">*</span>
            </Label>
            <Input id="customerName" {...register('customerName')} />
            {errors.customerName && (
              <p className="text-xs text-destructive">{errors.customerName.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="customerEmail">
              {t('customerInfo.email')} <span className="text-destructive">*</span>
            </Label>
            <Input id="customerEmail" type="email" {...register('customerEmail')} />
            {errors.customerEmail && (
              <p className="text-xs text-destructive">{errors.customerEmail.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="customerPhone">{t('customerInfo.phone')}</Label>
            <Input id="customerPhone" type="tel" {...register('customerPhone')} />
          </div>
        </section>

        <Separator />

        {/* ── Section 2: Branch + Fulfillment ──────────────────────────── */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold">{t('branch.title')}</h2>

          {branchesLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : items.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('branch.emptyCart')}</p>
          ) : (
            <div className="space-y-2">
              <TooltipProvider>
                {branches.map((branch) => (
                  <Tooltip key={branch.branchId} delayDuration={200}>
                    <TooltipTrigger asChild>
                      <div>
                        <Card
                          className={`cursor-pointer transition-colors ${
                            branch.disabled
                              ? 'cursor-not-allowed opacity-50'
                              : selectedBranchId === branch.branchId
                              ? 'border-primary bg-primary/5'
                              : 'hover:border-muted-foreground/40'
                          }`}
                          onClick={() => {
                            if (!branch.disabled) handleBranchSelect(branch.branchId)
                          }}
                        >
                          <CardContent className="p-4">
                            <p className="font-medium">{branch.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {branch.fulfillmentTypes.join(' / ')}
                            </p>
                          </CardContent>
                        </Card>
                      </div>
                    </TooltipTrigger>
                    {branch.disabled && branch.disabledReason && (
                      <TooltipContent>
                        <p>{t('branch.disabledTooltip')}</p>
                      </TooltipContent>
                    )}
                  </Tooltip>
                ))}
              </TooltipProvider>
              {errors.branchId && (
                <p className="text-xs text-destructive">{errors.branchId.message}</p>
              )}
            </div>
          )}

          {/* Fulfillment type selector */}
          {selectedBranchId && (() => {
            const selectedBranch = branches.find((b) => b.branchId === selectedBranchId)
            if (!selectedBranch) return null
            return (
              <div className="space-y-2">
                <Label>{t('fulfillment.title')}</Label>
                <div className="flex gap-2">
                  {selectedBranch.fulfillmentTypes.map((type) => (
                    <Button
                      key={type}
                      type="button"
                      variant={selectedFulfillmentType === type ? 'default' : 'outline'}
                      onClick={() => handleFulfillmentSelect(type)}
                    >
                      {type === 'PICKUP' ? t('fulfillment.pickup') : t('fulfillment.delivery')}
                    </Button>
                  ))}
                </div>
                {errors.fulfillmentType && (
                  <p className="text-xs text-destructive">{errors.fulfillmentType.message}</p>
                )}
              </div>
            )
          })()}
        </section>

        <Separator />

        {/* ── Section 3: Delivery Address (conditional) ────────────────── */}
        {watchedFulfillmentType === 'DELIVERY' && (
          <section className="space-y-4">
            <h2 className="text-lg font-semibold">{t('deliveryAddress.title')}</h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="street">
                  {t('deliveryAddress.street')} <span className="text-destructive">*</span>
                </Label>
                <Input id="street" {...register('street')} />
                {errors.street && (
                  <p className="text-xs text-destructive">{errors.street.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="number">
                  {t('deliveryAddress.number')} <span className="text-destructive">*</span>
                </Label>
                <Input id="number" {...register('number')} />
                {errors.number && (
                  <p className="text-xs text-destructive">{errors.number.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="floor">
                  {t('deliveryAddress.floor')}
                  <span className="ml-1 text-xs text-muted-foreground">({t('optional')})</span>
                </Label>
                <Input id="floor" {...register('floor')} />
              </div>

              <div className="space-y-2">
                <Label htmlFor="barrio">
                  {t('deliveryAddress.barrio')}
                  <span className="ml-1 text-xs text-muted-foreground">({t('optional')})</span>
                </Label>
                <Input id="barrio" {...register('barrio')} />
              </div>

              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="entreCalles">
                  {t('deliveryAddress.entreCalles')}
                  <span className="ml-1 text-xs text-muted-foreground">({t('optional')})</span>
                </Label>
                <Input id="entreCalles" {...register('entreCalles')} />
              </div>

              <div className="space-y-2">
                <Label htmlFor="city">
                  {t('deliveryAddress.city')} <span className="text-destructive">*</span>
                </Label>
                <Input id="city" {...register('city')} />
                {errors.city && (
                  <p className="text-xs text-destructive">{errors.city.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="province">
                  {t('deliveryAddress.province')} <span className="text-destructive">*</span>
                </Label>
                <Input id="province" {...register('province')} />
                {errors.province && (
                  <p className="text-xs text-destructive">{errors.province.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="postalCode">
                  {t('deliveryAddress.postalCode')} <span className="text-destructive">*</span>
                </Label>
                <Input id="postalCode" {...register('postalCode')} />
                {errors.postalCode && (
                  <p className="text-xs text-destructive">{errors.postalCode.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="deliveryNotes">
                  {t('deliveryAddress.deliveryNotes')}
                  <span className="ml-1 text-xs text-muted-foreground">({t('optional')})</span>
                </Label>
                <Input id="deliveryNotes" {...register('deliveryNotes')} />
              </div>
            </div>
          </section>
        )}

        <Separator />

        {/* ── Section 4: Payment Method ────────────────────────────────── */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold">{t('payment.title')}</h2>

          {!selectedBranchId ? (
            <p className="text-sm text-muted-foreground">{t('payment.selectBranchFirst')}</p>
          ) : methodsLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          ) : paymentMethods.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('payment.noMethods')}</p>
          ) : (
            <div className="space-y-2">
              {paymentMethods.map((method) => (
                <Card
                  key={method.id}
                  className={`cursor-pointer transition-colors ${
                    selectedPaymentMethodId === method.id
                      ? 'border-primary bg-primary/5'
                      : 'hover:border-muted-foreground/40'
                  }`}
                  onClick={() => setSelectedPaymentMethodId(method.id)}
                >
                  <CardContent className="flex items-center justify-between p-4">
                    <span className="font-medium">{method.label ?? method.type}</span>
                    {method.surchargeValue > 0 && (
                      <span className="text-xs text-muted-foreground">
                        {t('payment.surcharge')}{' '}
                        {method.surchargeType === 'PERCENTAGE'
                          ? `${method.surchargeValue}%`
                          : `$${method.surchargeValue}`}
                      </span>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </section>

        {/* ── Submit error ─────────────────────────────────────────────── */}
        {submitError && (
          <div className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
            {submitError}
          </div>
        )}

        {/* ── Submit button ────────────────────────────────────────────── */}
        {selectedPaymentMethodId && selectedMethod?.type !== 'MERCADOPAGO' && (
          <Button type="submit" size="lg" className="w-full" disabled={isPending}>
            {isPending ? t('payment.loading') : t('payment.placeOrder')}
          </Button>
        )}

        {/* For MP: show "Proceed to Payment" button */}
        {selectedPaymentMethodId && selectedMethod?.type === 'MERCADOPAGO' && (
          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={isPending}
          >
            {isPending ? t('payment.loading') : t('payment.proceedToPayment')}
          </Button>
        )}
      </form>

      {/* ── Order summary sidebar ──────────────────────────────────────────── */}
      <div>
        <CheckoutOrderSummary
          surchargeType={selectedMethod?.surchargeType ?? null}
          surchargeValue={selectedMethod?.surchargeValue ?? 0}
        />
      </div>
    </div>
  )
}
