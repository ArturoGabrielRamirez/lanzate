'use client'

/**
 * CheckoutStepCard
 *
 * Wraps each checkout section (customer info, branch/fulfillment, delivery
 * address, payment) in a numbered card so the flow reads as an ordered
 * checklist — step number, section title, then the fields — instead of a
 * flat stack of headings. Purely a visual wrapper; form state and
 * validation stay in the wrapped section components.
 */

import {
  StorefrontCard,
  StorefrontCardContent,
  StorefrontCardHeader,
  StorefrontCardTitle,
} from '@/features/storefront/components/ui/storefront-card'
import { STOREFRONT_PRIMARY_COLOR } from '@/features/storefront/constants/storefront-ui.constants'

interface CheckoutStepCardProps {
  step: number
  title: string
  children: React.ReactNode
  /** Whether the previous step is complete. Defaults to true (step 1 is always active). */
  isActive?: boolean
}

export function CheckoutStepCard({ step, title, children, isActive = true }: CheckoutStepCardProps) {
  return (
    <StorefrontCard
      inert={!isActive}
      className={`gap-0 py-0 transition-opacity duration-300 ${isActive ? '' : 'opacity-50'}`}
    >
      <StorefrontCardHeader className="flex items-center gap-3 px-5 py-4">
        <span
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--sf-primary) 15%, transparent)',
            color: STOREFRONT_PRIMARY_COLOR,
          }}
        >
          {step}
        </span>
        <StorefrontCardTitle className="text-base">{title}</StorefrontCardTitle>
      </StorefrontCardHeader>
      <StorefrontCardContent className="px-5 pb-4">{children}</StorefrontCardContent>
    </StorefrontCard>
  )
}
