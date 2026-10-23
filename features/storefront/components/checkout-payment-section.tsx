'use client'

import { OrderPaymentMethod } from '@prisma/client'
import { CheckCircle2 } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Item } from '@/features/global/components/item/item'
import { Skeleton } from '@/features/shadcn/components/ui/skeleton'
import type { CheckoutPaymentSectionProps } from '@/features/storefront/types/checkout.types'
import { METHOD_META } from '@/features/stores/constants/branch-payment-methods.constants'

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

  // Only custom (OTHER) methods use their configured label as the display
  // name — standard methods always show the canonical translated name, same
  // as the branch payment-methods admin config and the POS. A standard
  // method's `label` field isn't meant to override its display name.
  function getMethodDisplayName(type: string, label: string | null, customKey: string | null): string {
    if (customKey) return label || type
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
            // Reuse the same icon set (incl. the real MercadoPago logo) as the
            // branch payment-methods editor, so admin and storefront match.
            const { Icon: MethodIcon, className: methodIconClassName } =
              METHOD_META[method.type as OrderPaymentMethod] ?? METHOD_META[OrderPaymentMethod.OTHER]

            return (
              <Item
                key={method.id}
                interactive
                hover="none"
                padding="md"
                rounded="lg"
                showStatusDot={isSelected}
                statusDotColor="success"
                icon={
                  <span
                    className="flex h-9 w-9 items-center justify-center rounded-md"
                    style={{ backgroundColor: 'color-mix(in srgb, var(--sf-text) 6%, var(--sf-bg))' }}
                  >
                    <MethodIcon className={`h-4 w-4 ${methodIconClassName}`} />
                  </span>
                }
                label={getMethodDisplayName(method.type, method.label, method.customKey)}
                description={
                  method.surchargeValue > 0 ? (
                    <span style={sfMutedText}>
                      {t('payment.surcharge')}{' '}
                      {method.surchargeType === 'PERCENTAGE'
                        ? `${method.surchargeValue}%`
                        : `$${method.surchargeValue}`}
                    </span>
                  ) : undefined
                }
                suffix={
                  isSelected && (
                    <CheckCircle2 className="h-5 w-5 shrink-0" style={{ color: 'var(--sf-primary)' }} />
                  )
                }
                onClick={() => onSelect(method.id)}
                style={{
                  backgroundColor: isSelected
                    ? 'color-mix(in srgb, var(--sf-primary) 6%, var(--sf-bg))'
                    : 'var(--sf-bg)',
                  borderColor: isSelected
                    ? 'var(--sf-primary)'
                    : 'color-mix(in srgb, var(--sf-text) 12%, transparent)',
                }}
              />
            )
          })}
        </div>
      )}
    </div>
  )
}
