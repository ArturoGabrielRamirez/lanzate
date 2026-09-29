'use client'

import { useTranslations } from 'next-intl'

import { Card, CardContent } from '@/features/shadcn/components/ui/card'
import { Skeleton } from '@/features/shadcn/components/ui/skeleton'
import type { CheckoutPaymentSectionProps } from '@/features/storefront/types/checkout.types'

const sfMutedText = { color: 'color-mix(in srgb, var(--sf-text) 60%, transparent)' }

export function CheckoutPaymentSection({
  paymentMethods,
  methodsLoading,
  selectedBranchId,
  selectedPaymentMethodId,
  onSelect,
}: CheckoutPaymentSectionProps) {
  const t = useTranslations('storefront.checkout')
  const tMethodLabel = useTranslations('storefront.orderTracking.paymentMethodLabel')

  function getMethodDisplayName(type: string, label: string | null): string {
    if (label) return label
    try { return tMethodLabel(type as Parameters<typeof tMethodLabel>[0]) }
    catch { return type }
  }

  return (
    <div className="space-y-4">
      {!selectedBranchId ? (
        <p className="text-sm" style={sfMutedText}>{t('payment.selectBranchFirst')}</p>
      ) : methodsLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      ) : paymentMethods.length === 0 ? (
        <p className="text-sm" style={sfMutedText}>{t('payment.noMethods')}</p>
      ) : (
        <div className="space-y-2">
          {paymentMethods.map((method) => {
            const isSelected = selectedPaymentMethodId === method.id
            return (
              <Card
                key={method.id}
                className="cursor-pointer transition-colors"
                style={{
                  backgroundColor: isSelected
                    ? 'color-mix(in srgb, var(--sf-primary) 6%, var(--sf-bg))'
                    : 'var(--sf-bg)',
                  borderColor: isSelected
                    ? 'var(--sf-primary)'
                    : 'color-mix(in srgb, var(--sf-text) 12%, transparent)',
                }}
                onClick={() => onSelect(method.id)}
              >
                <CardContent className="flex items-center justify-between p-4">
                  <span className="font-medium" style={{ color: 'var(--sf-text)' }}>
                    {getMethodDisplayName(method.type, method.label)}
                  </span>
                  {method.surchargeValue > 0 && (
                    <span className="text-xs" style={sfMutedText}>
                      {t('payment.surcharge')}{' '}
                      {method.surchargeType === 'PERCENTAGE'
                        ? `${method.surchargeValue}%`
                        : `$${method.surchargeValue}`}
                    </span>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
