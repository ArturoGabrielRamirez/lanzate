'use client'

import { useTranslations } from 'next-intl'

import { Card, CardContent } from '@/features/shadcn/components/ui/card'
import { Skeleton } from '@/features/shadcn/components/ui/skeleton'
import type { CheckoutPaymentSectionProps } from '@/features/storefront/types/checkout.types'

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
    <section className="space-y-4">
      <h2 className="text-lg font-semibold">{t('payment.title')}</h2>

      {!selectedBranchId ? (
        <p className="text-sm text-muted-foreground">{t('payment.selectBranchFirst')}</p>
      ) : methodsLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      ) : paymentMethods.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('payment.noMethods')}</p>
      ) : (
        <div className="space-y-2">
          {paymentMethods.map((method) => (
            <Card
              key={method.id}
              className={`cursor-pointer transition-colors ${
                selectedPaymentMethodId === method.id
                  ? 'border-primary bg-primary/5'
                  : 'hover:border-muted-foreground/40'
              }`}
              onClick={() => onSelect(method.id)}
            >
              <CardContent className="flex items-center justify-between p-4">
                <span className="font-medium">
                  {getMethodDisplayName(method.type, method.label)}
                </span>
                {method.surchargeValue > 0 && (
                  <span className="text-xs text-muted-foreground">
                    {t('payment.surcharge')}{' '}
                    {method.surchargeType === 'PERCENTAGE'
                      ? `${method.surchargeValue}%`
                      : `$${method.surchargeValue}`}
                  </span>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </section>
  )
}
