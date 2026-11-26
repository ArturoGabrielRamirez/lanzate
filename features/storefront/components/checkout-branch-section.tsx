'use client'

import { CheckCircle2, Store } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { StorefrontButton } from '@/features/storefront/components/ui/storefront-button'
import { StorefrontLabel } from '@/features/storefront/components/ui/storefront-label'
import { StorefrontSelectableCard } from '@/features/storefront/components/ui/storefront-selectable-card'
import { StorefrontSkeleton } from '@/features/storefront/components/ui/storefront-skeleton'
import { StorefrontText } from '@/features/storefront/components/ui/storefront-text'
import { StorefrontTooltip, StorefrontTooltipContent, StorefrontTooltipProvider, StorefrontTooltipTrigger } from '@/features/storefront/components/ui/storefront-tooltip'
import { STOREFRONT_MUTED_TEXT_STYLE } from '@/features/storefront/constants/storefront-ui.constants'
import type { CheckoutBranchSectionProps } from '@/features/storefront/types/checkout.types'

export function CheckoutBranchSection({
  branches,
  branchesLoading,
  cartEmpty,
  selectedBranchId,
  selectedFulfillmentType,
  onBranchSelect,
  onFulfillmentSelect,
  selectionChanged,
  branchIdError,
  fulfillmentTypeError,
}: CheckoutBranchSectionProps) {
  const t = useTranslations('storefront.checkout')

  const selectedBranch = branches.find((b) => b.branchId === selectedBranchId)
  const allBranchesDisabled = branches.length > 0 && branches.every((b) => b.disabled)

  return (
    <div className="space-y-4">
      {branchesLoading ? (
        <div className="space-y-2">
          <StorefrontSkeleton className="h-14 w-full" />
          <StorefrontSkeleton className="h-14 w-full" />
        </div>
      ) : cartEmpty ? (
        <StorefrontText size="xs" muted className="text-sm">{t('branch.emptyCart')}</StorefrontText>
      ) : (
        <div className="space-y-2">
          {allBranchesDisabled && (
            <p className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm font-medium text-destructive">
              {t('branch.allDisabled')}
            </p>
          )}
          {selectionChanged && !allBranchesDisabled && (
            <p role="status" className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm" style={{ color: 'var(--sf-text)' }}>
              {t('branch.selectionChanged')}
            </p>
          )}
          <StorefrontTooltipProvider>
            {branches.map((branch) => {
              const isSelected = selectedBranchId === branch.branchId
              const fulfillmentLabel = branch.fulfillmentTypes
                .map((type) => (type === 'PICKUP' ? t('fulfillment.pickup') : t('fulfillment.delivery')))
                .join(' · ')

              return (
                <StorefrontTooltip key={branch.branchId} delayDuration={200}>
                  <StorefrontTooltipTrigger asChild>
                    <StorefrontSelectableCard
                      selected={isSelected}
                      disabled={branch.disabled}
                      onClick={() => onBranchSelect(branch.branchId)}
                    >
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md"
                        style={{
                          backgroundColor: 'color-mix(in srgb, var(--sf-primary) 12%, transparent)',
                          color: 'var(--sf-primary)',
                        }}
                      >
                        <Store className="h-4 w-4" />
                      </span>

                      <div className="flex min-w-0 flex-1 flex-col">
                        <span
                          className="text-sm font-medium truncate"
                          style={{ color: 'var(--sf-text)' }}
                        >
                          {branch.name || fulfillmentLabel}
                        </span>
                        {branch.name && (
                          <span className="text-xs truncate" style={STOREFRONT_MUTED_TEXT_STYLE}>
                            {fulfillmentLabel}
                          </span>
                        )}
                      </div>

                      {isSelected && (
                        <CheckCircle2
                          className="h-5 w-5 shrink-0"
                          style={{ color: 'var(--sf-primary)' }}
                        />
                      )}
                    </StorefrontSelectableCard>
                  </StorefrontTooltipTrigger>
                  {branch.disabled && branch.disabledReason && (
                    <StorefrontTooltipContent>
                      <p>{t('branch.disabledTooltip')}</p>
                    </StorefrontTooltipContent>
                  )}
                </StorefrontTooltip>
              )
            })}
          </StorefrontTooltipProvider>
          {branchIdError && (
            <p className="text-xs text-destructive">{branchIdError}</p>
          )}
        </div>
      )}

      {selectedBranch && (
        <div className="space-y-2">
          <StorefrontLabel>{t('fulfillment.title')}</StorefrontLabel>
          <div className="flex gap-2">
            {selectedBranch.fulfillmentTypes.map((type) => {
              const isActive = selectedFulfillmentType === type
              return (
                <StorefrontButton
                  key={type}
                  type="button"
                  variant={isActive ? 'default' : 'outline'}
                  style={
                    isActive
                      ? { backgroundColor: 'var(--sf-primary)', color: '#fff' }
                      : { color: 'var(--sf-text)' }
                  }
                  onClick={() => onFulfillmentSelect(type)}
                >
                  {type === 'PICKUP' ? t('fulfillment.pickup') : t('fulfillment.delivery')}
                </StorefrontButton>
              )
            })}
          </div>
          {fulfillmentTypeError && (
            <p className="text-xs text-destructive">{fulfillmentTypeError}</p>
          )}
        </div>
      )}
    </div>
  )
}
