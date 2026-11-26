'use client'

import { yupResolver } from '@hookform/resolvers/yup'
import { ShoppingBag } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useCallback, useEffect, useRef, useState, useTransition } from 'react'
import { FormProvider, useForm, type Resolver } from 'react-hook-form'

import { randomUuid } from '@/features/global/utils/random-uuid'
import { translateMessageKey } from '@/features/global/utils/translate-message-key'
import { resolveStorefrontCartPricesAction } from '@/features/sale-events/actions'
import { surchargeForBase } from '@/features/sales/utils/payment-surcharge'
import { resolvePosOrderErrorAction } from '@/features/sales/utils/resolve-pos-order-error'
import { CheckoutAccountRequired } from '@/features/storefront/components/checkout-account-required'
import { CheckoutBranchSection } from '@/features/storefront/components/checkout-branch-section'
import { CheckoutCustomerInfoSection } from '@/features/storefront/components/checkout-customer-info-section'
import { CheckoutDeliveryAddressSection } from '@/features/storefront/components/checkout-delivery-address-section'
import { CheckoutOrderSummary } from '@/features/storefront/components/checkout-order-summary'
import { CheckoutPaymentSection } from '@/features/storefront/components/checkout-payment-section'
import { CheckoutPlacingOrder } from '@/features/storefront/components/checkout-placing-order'
import { CheckoutSessionNotice } from '@/features/storefront/components/checkout-session-notice'
import { CheckoutStepCard } from '@/features/storefront/components/checkout-step-card'
import { StorefrontButton } from '@/features/storefront/components/ui/storefront-button'
import { StorefrontCard, StorefrontCardContent } from '@/features/storefront/components/ui/storefront-card'
import {
  StorefrontDialog,
  StorefrontDialogContent,
  StorefrontDialogFooter,
  StorefrontDialogHeader,
  StorefrontDialogTitle,
} from '@/features/storefront/components/ui/storefront-dialog'
import { StorefrontLink } from '@/features/storefront/components/ui/storefront-link'
import { StorefrontMarkdown } from '@/features/storefront/components/ui/storefront-markdown'
import { StorefrontText } from '@/features/storefront/components/ui/storefront-text'
import { StorefrontTitle } from '@/features/storefront/components/ui/storefront-title'
import { STOREFRONT_PRODUCTS_ROUTE } from '@/features/storefront/constants'
import { useCart } from '@/features/storefront/context/cart-context'
import { useLiveStorefrontAvailability } from '@/features/storefront/hooks/use-live-storefront-availability'
import { createGuestStorefrontOrderAction } from '@/features/storefront/orders/actions/create-guest-storefront-order.action'
import { createStorefrontOrderAction } from '@/features/storefront/orders/actions/create-storefront-order.action'
import { getStorefrontBranchesAction } from '@/features/storefront/orders/actions/get-storefront-branches.action'
import { getStorefrontMpPaymentLinkAction } from '@/features/storefront/orders/actions/get-storefront-mp-payment-link.action'
import { getStorefrontPaymentMethodsAction } from '@/features/storefront/orders/actions/get-storefront-payment-methods.action'
import { checkoutUiSchema } from '@/features/storefront/orders/schemas/checkout-ui.schema'
import type { CheckoutUiValues } from '@/features/storefront/orders/schemas/checkout-ui.schema'
import type { CreateStorefrontOrderInput } from '@/features/storefront/orders/types/create-storefront-order.types'
import type { CheckoutFormProps } from '@/features/storefront/types/checkout.types'
import type { StorefrontAvailabilityMap } from '@/features/storefront/types/storefront-availability.types'
import type { StorefrontBranch, StorefrontPaymentMethod } from '@/features/storefront/types/storefront-branches.types'
import { resolveCheckoutSessionOutcome } from '@/features/storefront/utils/checkout-session-outcome'
import type { CheckoutSessionOutcome } from '@/features/storefront/utils/checkout-session-outcome'
import { buildStorefrontCheckoutTotals } from '@/features/storefront/utils/checkout-totals'
import { resolveCheckoutBranchSelection } from '@/features/storefront/utils/resolve-checkout-branch-selection'

/** Nothing known yet: the live read fills it in (a stable object, not a new one per render) */
const NO_AVAILABILITY: StorefrontAvailabilityMap = {}

function buildFulfillmentInput(values: CheckoutUiValues) {
  if (values.fulfillmentType === 'DELIVERY') {
    return {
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
  }
  return { type: 'PICKUP' as const }
}

/**
 * Creates the order via the authenticated action (real userId, no claiming
 * needed later) when the buyer had a session as the page opened, and via the
 * guest action otherwise — or once that session turned out to be closed and
 * the buyer chose to continue as a guest. Both accept the same input (same
 * schema), and the guest action still uses a session started meanwhile.
 */
function submitOrder(signedIn: boolean, input: CreateStorefrontOrderInput) {
  return signedIn
    ? createStorefrontOrderAction(input)
    : createGuestStorefrontOrderAction(input)
}

export function CheckoutForm({
  storeId,
  subdomain,
  shippingFlatRate,
  shippingFreeAbove,
  storeLegalContent,
  storeName,
  isAuthenticated,
  allowGuestCheckout,
  taxRate,
  minimumOrderAmount,
  maximumOrderAmount,
  reservationMinutesMercadoPago,
  reservationHoursOther,
}: CheckoutFormProps) {
  const t = useTranslations('storefront.checkout')
  const tGlobal = useTranslations()
  const tMethodLabel = useTranslations('storefront.orderTracking.paymentMethodLabel')
  const router = useRouter()
  const { items, clearCart, syncItemPrices } = useCart()

  const [branches, setBranches] = useState<StorefrontBranch[]>([])
  const [paymentMethods, setPaymentMethods] = useState<StorefrontPaymentMethod[]>([])
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null)
  const [selectedFulfillmentType, setSelectedFulfillmentType] = useState<'PICKUP' | 'DELIVERY' | null>(null)
  const [selectedBranchRates, setSelectedBranchRates] = useState<{ flatRate: number | null; freeAbove: number | null }>({ flatRate: null, freeAbove: null })
  const [selectedPaymentMethodId, setSelectedPaymentMethodId] = useState<string | null>(null)
  const [branchesLoading, setBranchesLoading] = useState(true)
  const [methodsLoading, setMethodsLoading] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [branchSelectionChanged, setBranchSelectionChanged] = useState(false)
  // Set when the order exists and the cart is emptied: until the page changes, show "placing your order", not "empty cart"
  const [isPlacingOrder, setIsPlacingOrder] = useState(false)
  // Session closed after the page opened, or the store asks for an account:
  // shown instead of the plain error, with its own buttons
  const [sessionNotice, setSessionNotice] = useState<CheckoutSessionOutcome | null>(null)
  // Which action creates the order: starts from the session the page saw,
  // turns to the guest one once that session is found closed. A ref, so the
  // "Seguir como invitado" retry reads it right away (only handlers read it).
  const signedInSubmitRef = useRef(isAuthenticated)

  // Read by the branch-loading effect without re-running it on every choice
  const selectionRef = useRef({ branchId: selectedBranchId, fulfillmentType: selectedFulfillmentType })
  selectionRef.current = { branchId: selectedBranchId, fulfillmentType: selectedFulfillmentType }

  // Confirmation dialog state
  const [confirmOpen, setConfirmOpen] = useState(false)
  // Stash resolved form values between the submit gate and the dialog accept handler
  const pendingValuesRef = useRef<CheckoutUiValues | null>(null)

  const [isPending, startTransition] = useTransition()

  // One UUID per checkout, also over HTTP (randomUuid): crypto.randomUUID()
  // alone threw there and the page didn't open
  const [clientReferenceId] = useState(randomUuid)

  // Cart items can be a days-old localStorage snapshot — kept in a ref so the
  // price-reconciliation effect below can read the latest items without
  // re-running every time syncItemPrices changes their identity.
  const itemsRef = useRef(items)
  itemsRef.current = items
  const cartVariantIdsKey = items.map((item) => item.variantId).sort().join(',')

  // Which lines are digital, from the server (fase 6 of sales-digital-delivery-plan.md):
  // they aren't shipped, and an all-digital cart has nothing to pick up or ship
  const { availability: liveAvailability } = useLiveStorefrontAvailability(
    subdomain,
    items.map((item) => item.variantId),
    NO_AVAILABILITY,
  )
  const isDigitalLine = (variantId: string) => liveAvailability[variantId]?.isDigital === true
  const hasDigital = items.some((item) => isDigitalLine(item.variantId))
  const allDigital = items.length > 0 && items.every((item) => isDigitalLine(item.variantId))
  const cartStockKey = items.map((item) => `${item.variantId}:${item.quantity}`).sort().join(',')

  const formMethods = useForm<CheckoutUiValues>({
    resolver: yupResolver(checkoutUiSchema) as unknown as Resolver<CheckoutUiValues>,
  })
  const {
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = formMethods

  const watchedFulfillmentType = watch('fulfillmentType')
  const watchedCustomerName = watch('customerName')
  const watchedCustomerEmail = watch('customerEmail')
  const watchedStreet = watch('street')
  const watchedNumber = watch('number')
  const watchedCity = watch('city')
  const watchedProvince = watch('province')
  const watchedPostalCode = watch('postalCode')

  // All digital: the pickup/delivery step is hidden and nothing is sent, but the
  // form's own rules ask for an address on DELIVERY — keep it on PICKUP so a
  // branch that only ships doesn't block the order with fields nobody sees
  useEffect(() => {
    if (allDigital && watchedFulfillmentType !== 'PICKUP') setValue('fulfillmentType', 'PICKUP')
  }, [allDigital, watchedFulfillmentType, setValue])

  // Branch-level rates override store-level rates
  const effectiveShippingFlatRate = selectedBranchRates.flatRate ?? shippingFlatRate
  const effectiveShippingFreeAbove = selectedBranchRates.freeAbove ?? shippingFreeAbove

  // Same calculator as the server (tax on products, branch → store shipping, minimum)
  const checkoutTotals = buildStorefrontCheckoutTotals({
    items: items.map((item) => ({ ...item, isDigital: isDigitalLine(item.variantId) })),
    taxRate,
    fulfillmentType: allDigital ? null : selectedFulfillmentType,
    shippingFlatRate: effectiveShippingFlatRate,
    shippingFreeAbove: effectiveShippingFreeAbove,
    minimumOrderAmount,
    maximumOrderAmount,
  })

  /** The method's surcharge on the whole sale — same rule as the server (point 14). */
  function surchargeFor(method: StorefrontPaymentMethod | null) {
    return method
      ? surchargeForBase(checkoutTotals.total, { type: method.surchargeType, value: method.surchargeValue })
      : 0
  }

  /** Items + what the buyer saw — the server compares it and rejects if prices changed. */
  function buildOrderItems() {
    return items.map((item) => ({
      variantId: item.variantId,
      productId: item.productId,
      quantity: item.quantity,
      expectedUnitPrice: item.unitPrice,
      expectedSaleEventIds: item.saleEventIds ?? [],
    }))
  }

  /** The order as sent — the same for the first try and a guest retry (same clientReferenceId). */
  function buildOrderInput(values: CheckoutUiValues, method: StorefrontPaymentMethod): CreateStorefrontOrderInput {
    return {
      storeId,
      branchId: values.branchId,
      items: buildOrderItems(),
      // All digital: no pickup or delivery — the server makes it a digital delivery
      fulfillment: allDigital ? undefined : buildFulfillmentInput(values),
      customerName: values.customerName,
      customerEmail: values.customerEmail,
      customerPhone: values.customerPhone,
      clientReferenceId,
      expectedTotal: checkoutTotals.total,
      expectedSurchargeTotal: surchargeFor(method),
      paymentMethodId: method.id,
    }
  }

  /**
   * Shows the error and refreshes what went stale so the summary updates: the
   * cart prices when they changed, the branch's payment methods when a method
   * was turned off or its surcharge changed (M22).
   */
  function handleOrderError(message: string, messageValues?: Record<string, string | number | Date>) {
    const sessionOutcome = resolveCheckoutSessionOutcome(message, { allowGuestCheckout })
    if (sessionOutcome) {
      // Nothing was created: the next try goes through the guest action
      signedInSubmitRef.current = false
      setSessionNotice(sessionOutcome)
      return
    }
    setSubmitError(
      translateMessageKey(message, tGlobal, tGlobal('global.errors.unexpected'), messageValues)
    )
    const action = resolvePosOrderErrorAction(message)
    if (action.refreshPricing) void syncCartPrices()
    if (action.reloadPaymentMethods && selectedBranchId) void loadPaymentMethods(selectedBranchId)
  }

  // ── Reconcile cart prices against currently-running promotions ──────────────
  // Runs once per distinct set of cart variants (not on every render) so the
  // sidebar reflects what the order will actually be created with — never the
  // source of truth for charging, which is resolved again, independently, at
  // order creation time.
  const syncCartPrices = useCallback(async () => {
    if (itemsRef.current.length === 0) return
    const result = await resolveStorefrontCartPricesAction({
      storeId,
      items: itemsRef.current.map((item) => ({ variantId: item.variantId, productId: item.productId })),
    })
    if (!result.hasError && result.payload) {
      syncItemPrices(result.payload)
    }
  }, [storeId, syncItemPrices])

  useEffect(() => {
    void syncCartPrices()
  }, [cartVariantIdsKey, syncCartPrices])

  // ── Fetch branches when what's in the cart changes ──────────────────────────
  // Keyed on variants + quantities (what stock depends on), not on prices, so a
  // price re-sync doesn't reload them. A reload keeps the buyer's choice while
  // it's still offered, and says so when it had to change (M27).
  useEffect(() => {
    const currentItems = itemsRef.current
    if (currentItems.length === 0) {
      setBranchesLoading(false)
      return
    }
    setBranchesLoading(true)
    const cartItems = currentItems.map((item) => ({ variantId: item.variantId, quantity: item.quantity }))
    getStorefrontBranchesAction({ storeId, cartItems }).then((result) => {
      setBranchesLoading(false)
      if (result.hasError) return
      const loaded = result.payload ?? []
      setBranches(loaded)
      const selection = resolveCheckoutBranchSelection(loaded, selectionRef.current)
      setBranchSelectionChanged(selection.changed)
      setSelectedBranchId(selection.branchId)
      setValue('branchId', selection.branchId ?? (undefined as unknown as string))
      const branch = loaded.find((b) => b.branchId === selection.branchId)
      setSelectedBranchRates({ flatRate: branch?.deliveryFlatRate ?? null, freeAbove: branch?.deliveryFreeAbove ?? null })
      setSelectedFulfillmentType(selection.fulfillmentType)
      setValue('fulfillmentType', selection.fulfillmentType ?? (undefined as unknown as 'PICKUP' | 'DELIVERY'))
    })
  }, [storeId, cartStockKey, setValue])

  // ── Payment methods of the branch ───────────────────────────────────────────
  // A reload keeps the buyer's choice while that method is still offered.
  const loadPaymentMethods = useCallback(async (branchId: string) => {
    setMethodsLoading(true)
    const result = await getStorefrontPaymentMethodsAction({ branchId })
    setMethodsLoading(false)
    if (result.hasError) return
    const loaded = result.payload ?? []
    setPaymentMethods(loaded)
    setSelectedPaymentMethodId((current) => (current && loaded.some((m) => m.id === current) ? current : null))
  }, [])

  useEffect(() => {
    if (!selectedBranchId) return
    setSelectedPaymentMethodId(null)
    void loadPaymentMethods(selectedBranchId)
  }, [selectedBranchId, loadPaymentMethods])

  function handleBranchSelect(branchId: string) {
    if (branchId === selectedBranchId) return
    setBranchSelectionChanged(false)
    setSelectedBranchId(branchId)
    setValue('branchId', branchId)
    setSelectedFulfillmentType(null)
    setValue('fulfillmentType', undefined as unknown as 'PICKUP' | 'DELIVERY')
    const branch = branches.find((b) => b.branchId === branchId)
    setSelectedBranchRates({ flatRate: branch?.deliveryFlatRate ?? null, freeAbove: branch?.deliveryFreeAbove ?? null })
  }

  function handleFulfillmentSelect(type: 'PICKUP' | 'DELIVERY') {
    setBranchSelectionChanged(false)
    setSelectedFulfillmentType(type)
    setValue('fulfillmentType', type)
  }

  // ── Submit gate — opens confirmation dialog instead of creating order ───────
  function onSubmit(values: CheckoutUiValues) {
    if (!selectedPaymentMethodId) return
    // Stash validated values and open the confirmation dialog.
    // Actual order creation happens when the buyer clicks "Acepto y confirmo".
    pendingValuesRef.current = values
    setConfirmOpen(true)
  }

  // ── Actual order creation (invoked from inside the confirmation dialog) ─────
  function executeOrderCreation(values: CheckoutUiValues) {
    if (!selectedPaymentMethodId) return
    const selectedMethod = paymentMethods.find((m) => m.id === selectedPaymentMethodId)
    if (!selectedMethod) return

    if (selectedMethod.type === 'MERCADOPAGO') {
      handleMpSubmit(values, selectedMethod)
      return
    }

    startTransition(async () => {
      setSubmitError(null)
      const result = await submitOrder(signedInSubmitRef.current, buildOrderInput(values, selectedMethod))
      if (result.hasError) {
        handleOrderError(result.message, result.messageValues)
        return
      }
      setIsPlacingOrder(true)
      clearCart()
      router.push(`/s/${subdomain}/orders/${result.payload!.orderId}`)
    })
  }

  function handleMpSubmit(values: CheckoutUiValues, selectedMethod: StorefrontPaymentMethod) {
    startTransition(async () => {
      setSubmitError(null)
      const result = await submitOrder(signedInSubmitRef.current, buildOrderInput(values, selectedMethod))
      if (result.hasError) {
        handleOrderError(result.message, result.messageValues)
        return
      }
      setIsPlacingOrder(true)
      clearCart()
      const orderId = result.payload!.orderId
      // Pay on Mercado Pago (block 2): no card form here. If the link can't be
      // created right now, the order page offers "Pagar con Mercado Pago".
      const link = await getStorefrontMpPaymentLinkAction({ orderId, subdomain })
      if (!link.hasError && link.payload) {
        window.location.assign(link.payload.initPoint)
        return
      }
      router.push(`/s/${subdomain}/orders/${orderId}`)
    })
  }

  // ── "Seguir como invitado" — the terms are already accepted: validate what
  // the form holds now (the buyer may have edited it) and send it as a guest ─
  function handleContinueAsGuest() {
    void handleSubmit((values) => {
      pendingValuesRef.current = values
      setSessionNotice(null)
      executeOrderCreation(values)
    })()
  }

  // ── Confirmation dialog — accept handler ────────────────────────────────────
  function handleConfirmAccept() {
    const values = pendingValuesRef.current
    if (!values) return
    setConfirmOpen(false)
    executeOrderCreation(values)
  }

  // ── Empty cart — nothing to check out, send the buyer back to the catalog ──
  if (items.length === 0 && isPlacingOrder) return <CheckoutPlacingOrder />
  if (items.length === 0) {
    return (
      <>
        <StorefrontTitle as="h1" size="lg" className="mb-6">
          {t('pageTitle')}
        </StorefrontTitle>
        <StorefrontCard>
          <StorefrontCardContent className="flex flex-col items-center gap-3 py-16 text-center">
            <ShoppingBag
              className="h-10 w-10"
              style={{ color: 'color-mix(in srgb, var(--sf-text) 35%, transparent)' }}
            />
            <StorefrontText size="xs" className="text-lg font-semibold">
              {t('emptyCart.title')}
            </StorefrontText>
            <p className="max-w-xs text-sm" style={{ color: 'color-mix(in srgb, var(--sf-text) 60%, transparent)' }}>
              {t('emptyCart.description')}
            </p>
            <StorefrontButton
              asChild
              className="mt-2"
            >
              <StorefrontLink variant="plain" href={`/s/${subdomain}${STOREFRONT_PRODUCTS_ROUTE}`}>{t('emptyCart.cta')}</StorefrontLink>
            </StorefrontButton>
          </StorefrontCardContent>
        </StorefrontCard>
      </>
    )
  }

  const selectedMethod = paymentMethods.find((m) => m.id === selectedPaymentMethodId) ?? null

  // Display name for the order summary. Only custom (OTHER) methods use
  // their configured label — standard methods always show the canonical
  // translated name, same rule as CheckoutPaymentSection, the branch
  // payment-methods admin config, and the POS.
  const paymentMethodName = selectedMethod
    ? selectedMethod.customKey
      ? selectedMethod.label || selectedMethod.type
      : (() => {
          try {
            return tMethodLabel(selectedMethod.type as Parameters<typeof tMethodLabel>[0])
          } catch {
            return selectedMethod.type
          }
        })()
    : null

  const surchargeTotal = surchargeFor(selectedMethod)

  // Step numbers shift depending on whether the delivery-address step is shown
  const showAddressStep = !allDigital && watchedFulfillmentType === 'DELIVERY'
  const paymentStepNumber = showAddressStep ? 4 : 3

  // ── Step gating — each card "lights up" only once the required fields of
  // the previous step are filled in, so the flow reads as a progressive
  // checklist rather than a flat stack of equally-prominent cards. ─────────
  const isFilled = (value?: string | null) => Boolean(value && value.trim().length > 0)

  const customerInfoComplete = isFilled(watchedCustomerName) && isFilled(watchedCustomerEmail)
  const branchComplete = Boolean(selectedBranchId) && (allDigital || Boolean(selectedFulfillmentType))
  const addressComplete =
    isFilled(watchedStreet) &&
    isFilled(watchedNumber) &&
    isFilled(watchedCity) &&
    isFilled(watchedProvince) &&
    isFilled(watchedPostalCode)

  const branchStepActive = customerInfoComplete
  const addressStepActive = branchStepActive && branchComplete
  const paymentStepActive = showAddressStep
    ? addressStepActive && addressComplete
    : branchStepActive && branchComplete

  return (
    <>
      {/* Page title sits above both columns so the form column and the
          order summary column start flush at the same top edge. */}
      <StorefrontTitle as="h1" size="lg" className="mb-6">
        {t('pageTitle')}
      </StorefrontTitle>

      <FormProvider {...formMethods}>
      {/* No `items-start` here: the summary column's wrapper div is the actual
          grid item, and it needs to stretch to the row's full height so the
          sticky card inside it has room to stay pinned while the (taller)
          form column scrolls past. */}
      <div className="grid gap-8 lg:grid-cols-[1fr_500px]">
        {/* The store asks for an account and there is no session: sign in or
            sign up first (the server would reject a guest order anyway) */}
        {!isAuthenticated && !allowGuestCheckout ? (
          <CheckoutAccountRequired subdomain={subdomain} />
        ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <CheckoutStepCard step={1} title={t('customerInfo.title')}>
            <CheckoutCustomerInfoSection />
          </CheckoutStepCard>

          {allDigital && selectedBranchId ? (
            <CheckoutStepCard step={2} title={t('digital.title')} isActive={branchStepActive}>
              <p className="text-sm" style={{ color: 'color-mix(in srgb, var(--sf-text) 70%, transparent)' }}>
                {t('digital.description')}
              </p>
            </CheckoutStepCard>
          ) : (
          <CheckoutStepCard step={2} title={t('branch.title')} isActive={branchStepActive}>
            {hasDigital && (
              <p className="mb-3 text-sm" style={{ color: 'color-mix(in srgb, var(--sf-text) 70%, transparent)' }}>
                {t('digital.mixedNote')}
              </p>
            )}
            <CheckoutBranchSection
              branches={branches}
              branchesLoading={branchesLoading}
              cartEmpty={items.length === 0}
              selectedBranchId={selectedBranchId}
              selectedFulfillmentType={selectedFulfillmentType}
              onBranchSelect={handleBranchSelect}
              onFulfillmentSelect={handleFulfillmentSelect}
              selectionChanged={branchSelectionChanged}
              branchIdError={errors.branchId?.message}
              fulfillmentTypeError={errors.fulfillmentType?.message}
            />
          </CheckoutStepCard>
          )}

          {showAddressStep && (
            <CheckoutStepCard step={3} title={t('deliveryAddress.title')} isActive={addressStepActive}>
              <CheckoutDeliveryAddressSection />
            </CheckoutStepCard>
          )}

          <CheckoutStepCard step={paymentStepNumber} title={t('payment.title')} isActive={paymentStepActive}>
            <CheckoutPaymentSection
              paymentMethods={paymentMethods}
              methodsLoading={methodsLoading}
              selectedBranchId={selectedBranchId}
              selectedPaymentMethodId={selectedPaymentMethodId}
              onSelect={setSelectedPaymentMethodId}
            />
          </CheckoutStepCard>

          {sessionNotice && (
            <CheckoutSessionNotice
              kind={sessionNotice}
              subdomain={subdomain}
              onContinueAsGuest={handleContinueAsGuest}
              disabled={isPending}
            />
          )}

          {submitError && (
            <div className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
              {submitError}
            </div>
          )}

          {selectedMethod && (
            <p className="text-xs" style={{ color: 'color-mix(in srgb, var(--sf-text) 60%, transparent)' }}>
              {selectedMethod.type === 'MERCADOPAGO'
                ? t('payment.mpRedirectNotice', { minutes: reservationMinutesMercadoPago })
                : t('payment.reservationNotice', { hours: reservationHoursOther })}
            </p>
          )}

          {/* Hidden while a session notice is up: the buyer picks one of its buttons */}
          {selectedPaymentMethodId && !sessionNotice && (
            <StorefrontButton
              type="submit"
              size="lg"
              className="w-full"
              disabled={isPending || checkoutTotals.belowMinimum || checkoutTotals.aboveMaximum}
            >
              {isPending
                ? t('payment.loading')
                : selectedMethod?.type === 'MERCADOPAGO'
                ? t('payment.proceedToPayment')
                : t('payment.placeOrder')}
            </StorefrontButton>
          )}
        </form>
        )}

        <div>
          <CheckoutOrderSummary
            totals={checkoutTotals}
            taxRate={taxRate}
            shippingFlatRate={effectiveShippingFlatRate}
            minimumOrderAmount={minimumOrderAmount}
            maximumOrderAmount={maximumOrderAmount}
            fulfillmentType={allDigital ? null : selectedFulfillmentType}
            paymentMethodName={paymentMethodName}
            surchargeTotal={surchargeTotal}
          />
        </div>
      </div>
      </FormProvider>

      {/* Confirmation dialog — shown when buyer submits the form and all validations pass */}
      <StorefrontDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <StorefrontDialogContent size="md">
          <StorefrontDialogHeader>
            <StorefrontDialogTitle>{t('confirmationDialog.title')}</StorefrontDialogTitle>
          </StorefrontDialogHeader>

          {/* T&C content or generic fallback */}
          {storeLegalContent ? (
            <div className="overflow-y-auto max-h-[60vh]">
              <StorefrontMarkdown content={storeLegalContent} />
            </div>
          ) : (
            <StorefrontText size="xs" muted>
              {t('confirmationDialog.fallbackContent', { storeName })}
            </StorefrontText>
          )}

          <StorefrontDialogFooter>
            <StorefrontButton
              type="button"
              variant="outline"
              onClick={() => setConfirmOpen(false)}
              disabled={isPending}
            >
              {t('confirmationDialog.cancelButton')}
            </StorefrontButton>
            <StorefrontButton
              onClick={handleConfirmAccept}
              disabled={isPending}
            >
              {isPending ? t('payment.loading') : t('confirmationDialog.acceptButton')}
            </StorefrontButton>
          </StorefrontDialogFooter>
        </StorefrontDialogContent>
      </StorefrontDialog>
    </>
  )
}
