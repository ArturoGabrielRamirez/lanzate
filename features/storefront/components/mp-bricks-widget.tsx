'use client'

/**
 * MpBricksWidget
 *
 * Embeds the MercadoPago Bricks Payment component for inline checkout.
 * Lazy-loads @mercadopago/sdk-react only on mount to avoid including the
 * MP SDK bundle on every checkout page view.
 *
 * Flow:
 * 1. On mount: calls createMpBricksPreferenceAction(orderId) to get preferenceId
 * 2. Initializes MP with the public key
 * 3. Renders <Payment> Bricks component with preferenceId
 * 4. On Bricks onSubmit success: redirects to /s/[subdomain]/orders/[orderId]
 */

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'

import { Skeleton } from '@/features/shadcn/components/ui/skeleton'
import { createMpBricksPreferenceAction } from '@/features/storefront/orders/actions/create-mp-bricks-preference.action'
import type { MpBricksWidgetProps } from '@/features/storefront/types/checkout.types'

export function MpBricksWidget({ orderId, subdomain }: MpBricksWidgetProps) {
  const router = useRouter()
  const [preferenceId, setPreferenceId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [mpReady, setMpReady] = useState(false)
  const initCalledRef = useRef(false)

  // Step 1: Fetch preference from the server
  useEffect(() => {
    if (initCalledRef.current) return
    initCalledRef.current = true

    async function fetchPreference() {
      const result = await createMpBricksPreferenceAction({ orderId })
      if (result.hasError) {
        setError(result.message)
        return
      }
      setPreferenceId(result.payload!.preferenceId)
    }

    void fetchPreference()
  }, [orderId])

  // Step 2: Dynamically initialize MP once we have preferenceId
  useEffect(() => {
    if (!preferenceId) return

    async function initMP() {
      const { initMercadoPago } = await import('@mercadopago/sdk-react')
      const publicKey = process.env.NEXT_PUBLIC_MP_PUBLIC_KEY
      if (!publicKey) {
        setError('MercadoPago public key is not configured')
        return
      }
      initMercadoPago(publicKey, { locale: 'es-AR' })
      setMpReady(true)
    }

    void initMP()
  }, [preferenceId])

  if (error) {
    return (
      <div className="rounded-md border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
        {error}
      </div>
    )
  }

  if (!preferenceId || !mpReady) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-2/3" />
      </div>
    )
  }

  // Step 3: Render MP Bricks Payment widget (lazy import at render time)
  return <MpPaymentBricks preferenceId={preferenceId} orderId={orderId} subdomain={subdomain} />
}

/**
 * Inner component rendered only after MP is initialized.
 * Dynamically imports Payment to ensure it's loaded after initMercadoPago.
 */
function MpPaymentBricks({
  preferenceId,
  orderId,
  subdomain,
}: {
  preferenceId: string
  orderId: string
  subdomain: string
}) {
  const router = useRouter()
  const [PaymentComponent, setPaymentComponent] = useState<React.ComponentType<{
    initialization: { amount: number; preferenceId: string }
    onSubmit: (formData: unknown) => Promise<void>
    onReady?: () => void
    onError?: (error: unknown) => void
  }> | null>(null)

  useEffect(() => {
    async function loadPayment() {
      const mod = await import('@mercadopago/sdk-react')
      setPaymentComponent(() => mod.Payment as typeof PaymentComponent)
    }
    void loadPayment()
  }, [])

  if (!PaymentComponent) {
    return <Skeleton className="h-48 w-full" />
  }

  async function handleSubmit() {
    // MP Bricks handles the actual payment submission internally.
    // On success, redirect to the order tracking page.
    router.push(`/s/${subdomain}/orders/${orderId}`)
  }

  return (
    <PaymentComponent
      initialization={{ amount: 0, preferenceId }}
      onSubmit={handleSubmit}
      onError={(err) => console.error('MP Bricks error:', err)}
    />
  )
}
