'use client'

import { useTranslations } from 'next-intl'

import { Button } from '@/features/shadcn/components/ui/button'
import { Card, CardContent } from '@/features/shadcn/components/ui/card'
import { Label } from '@/features/shadcn/components/ui/label'
import { Skeleton } from '@/features/shadcn/components/ui/skeleton'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/features/shadcn/components/ui/tooltip'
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
  branchIdError,
  fulfillmentTypeError,
}: CheckoutBranchSectionProps) {
  const t = useTranslations('storefront.checkout')

  const selectedBranch = branches.find((b) => b.branchId === selectedBranchId)

  return (
    <div className="space-y-4">
      {branchesLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : cartEmpty ? (
        <p className="text-sm" style={sfMutedText}>{t('branch.emptyCart')}</p>
      ) : (
        <div className="space-y-2">
          <TooltipProvider>
            {branches.map((branch) => {
              const isSelected = selectedBranchId === branch.branchId
              return (
                <Tooltip key={branch.branchId} delayDuration={200}>
                  <TooltipTrigger asChild>
                    <div>
                      <Card
                        className={`transition-colors ${
                          branch.disabled
                            ? 'cursor-not-allowed opacity-50'
                            : 'cursor-pointer'
                        }`}
                        style={{
                          backgroundColor: isSelected
                            ? 'color-mix(in srgb, var(--sf-primary) 6%, var(--sf-bg))'
                            : 'var(--sf-bg)',
                          borderColor: isSelected
                            ? 'var(--sf-primary)'
                            : 'color-mix(in srgb, var(--sf-text) 12%, transparent)',
                        }}
                        onClick={() => {
                          if (!branch.disabled) onBranchSelect(branch.branchId)
                        }}
                      >
                        <CardContent className="p-4">
                          {branch.name && (
                            <p className="font-medium" style={{ color: 'var(--sf-text)' }}>
                              {branch.name}
                            </p>
                          )}
                          <p
                            className={branch.name ? 'text-xs mt-0.5' : 'text-xs font-medium'}
                            style={branch.name ? sfMutedText : { color: 'var(--sf-text)' }}
                          >
                            {branch.fulfillmentTypes
                              .map((type) =>
                                type === 'PICKUP' ? t('fulfillment.pickup') : t('fulfillment.delivery')
                              )
                              .join(' · ')}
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
