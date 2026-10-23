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
  BaseCard,
  BaseCardContent,
  BaseCardHeader,
} from '@/features/global/components/base-card/base-card'

interface CheckoutStepCardProps {
  step: number
  title: string
  children: React.ReactNode
  /** Whether the previous step is complete. Defaults to true (step 1 is always active). */
  isActive?: boolean
}

export function CheckoutStepCard({ step, title, children, isActive = true }: CheckoutStepCardProps) {
  return (
    <BaseCard
      padding="none"
      rounded="xl"
      inert={!isActive}
      className={`transition-opacity duration-300 ${isActive ? '' : 'opacity-50'}`}
      style={{
        backgroundColor: 'var(--sf-bg)',
        borderColor: 'color-mix(in srgb, var(--sf-text) 12%, transparent)',
      }}
    >
      <BaseCardHeader
        icon={
          <span
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--sf-primary) 15%, transparent)',
              color: 'var(--sf-primary)',
            }}
          >
            {step}
          </span>
        }
        title={<span style={{ color: 'var(--sf-text)' }}>{title}</span>}
      />
      <BaseCardContent className="pt-0">{children}</BaseCardContent>
    </BaseCard>
  )
}
