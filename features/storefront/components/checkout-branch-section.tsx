'use client'

import { CheckCircle2, Store } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Item } from '@/features/global/components/item/item'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/features/global/components/tooltip/tooltip'
import { Button } from '@/features/shadcn/components/ui/button'
import { Label } from '@/features/shadcn/components/ui/label'
import { Skeleton } from '@/features/shadcn/components/ui/skeleton'
import type { CheckoutBranchSectionProps } from '@/features/storefront/types/checkout.types'

const sfMutedText = { color: 'color-mix(in srgb, var(--sf-text) 60%, transparent)' }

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
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      ) : cartEmpty ? (
        <p className="text-sm" style={sfMutedText}>{t('branch.emptyCart')}</p>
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
          <TooltipProvider>
            {branches.map((branch) => {
              const isSelected = selectedBranchId === branch.branchId
              const fulfillmentLabel = branch.fulfillmentTypes
                .map((type) => (type === 'PICKUP' ? t('fulfillment.pickup') : t('fulfillment.delivery')))
                .join(' · ')

              return (
                <Tooltip key={branch.branchId} delayDuration={200}>
                  <TooltipTrigger asChild>
                    <Item
                      interactive={!branch.disabled}
                      hover="none"
                      padding="sm"
                      rounded="lg"
                      className={branch.disabled ? 'cursor-not-allowed opacity-50' : undefined}
                      onClick={() => {
                        if (!branch.disabled) onBranchSelect(branch.branchId)
                      }}
                      style={{
                        backgroundColor: isSelected
                          ? 'color-mix(in srgb, var(--sf-primary) 6%, var(--sf-bg))'
                          : 'var(--sf-bg)',
                        borderColor: isSelected
                          ? 'var(--sf-primary)'
                          : 'color-mix(in srgb, var(--sf-text) 12%, transparent)',
                      }}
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
                          <span className="text-xs truncate" style={sfMutedText}>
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
                    </Item>
                  </TooltipTrigger>
                  {branch.disabled && branch.disabledReason && (
                    <TooltipContent>
                      <p>{t('branch.disabledTooltip')}</p>
                    </TooltipContent>
                  )}
                </Tooltip>
              )
            })}
          </TooltipProvider>
          {branchIdError && (
            <p className="text-xs text-destructive">{branchIdError}</p>
          )}
        </div>
      )}

      {selectedBranch && (
        <div className="space-y-2">
          <Label style={{ color: 'var(--sf-text)' }}>{t('fulfillment.title')}</Label>
          <div className="flex gap-2">
            {selectedBranch.fulfillmentTypes.map((type) => {
              const isActive = selectedFulfillmentType === type
              return (
                <Button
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
                </Button>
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
