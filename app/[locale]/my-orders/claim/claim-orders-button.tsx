'use client'

/**
 * ClaimOrdersButton
 *
 * Small client component that wraps the claimAnonymousOrdersAction call
 * in a useTransition so it shows a loading state while claiming orders.
 * The action handles the redirect to dashboard internally.
 */

import { useTransition } from 'react'

import { claimAnonymousOrdersAction } from '@/features/auth/actions/claim-anonymous-orders.action'
import { Button } from '@/features/shadcn/components/ui/button'

export function ClaimOrdersButton({ redirectTo }: { redirectTo?: string }) {
  const [isPending, startTransition] = useTransition()

  function handleClaim() {
    startTransition(async () => {
      await claimAnonymousOrdersAction(redirectTo)
    })
  }

  return (
    <Button
      size="lg"
      className="w-full"
      onClick={handleClaim}
      disabled={isPending}
    >
      {isPending ? 'Vinculando pedidos...' : 'Vincular mis pedidos'}
    </Button>
  )
}
