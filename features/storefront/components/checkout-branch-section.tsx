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
    <section className="space-y-4">
      <h2 className="text-lg font-semibold">{t('branch.title')}</h2>

      {branchesLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : cartEmpty ? (
        <p className="text-sm text-muted-foreground">{t('branch.emptyCart')}</p>
      ) : (
        <div className="space-y-2">
          <TooltipProvider>
            {branches.map((branch) => (
              <Tooltip key={branch.branchId} delayDuration={200}>
                <TooltipTrigger asChild>
                  <div>
                    <Card
                      className={`transition-colors ${
                        branch.disabled
                          ? 'cursor-not-allowed opacity-50'
                          : selectedBranchId === branch.branchId
                          ? 'border-primary bg-primary/5'
                          : 'cursor-pointer hover:border-muted-foreground/40'
                      }`}
                      onClick={() => {
                        if (!branch.disabled) onBranchSelect(branch.branchId)
                      }}
                    >
                      <CardContent className="p-4">
                        {branch.name && (
                          <p className="font-medium">{branch.name}</p>
                        )}
                        <p className={`text-xs ${branch.name ? 'text-muted-foreground mt-0.5' : 'font-medium'}`}>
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
            ))}
          </TooltipProvider>
          {branchIdError && (
            <p className="text-xs text-destructive">{branchIdError}</p>
          )}
        </div>
      )}

      {selectedBranch && (
        <div className="space-y-2">
          <Label>{t('fulfillment.title')}</Label>
          <div className="flex gap-2">
            {selectedBranch.fulfillmentTypes.map((type) => (
              <Button
                key={type}
                type="button"
                variant={selectedFulfillmentType === type ? 'default' : 'outline'}
                onClick={() => onFulfillmentSelect(type)}
              >
                {type === 'PICKUP' ? t('fulfillment.pickup') : t('fulfillment.delivery')}
              </Button>
            ))}
          </div>
          {fulfillmentTypeError && (
            <p className="text-xs text-destructive">{fulfillmentTypeError}</p>
          )}
        </div>
      )}
    </section>
  )
}
