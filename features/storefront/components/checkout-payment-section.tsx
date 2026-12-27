'use client'

import { OrderPaymentMethod } from '@prisma/client'
import { CheckCircle2 } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { StorefrontSelectableCard } from '@/features/storefront/components/ui/storefront-selectable-card'
import { StorefrontSkeleton } from '@/features/storefront/components/ui/storefront-skeleton'
import { StorefrontText } from '@/features/storefront/components/ui/storefront-text'
import { STOREFRONT_PRIMARY_COLOR } from '@/features/storefront/constants/storefront-ui.constants'
import type { CheckoutPaymentSectionProps } from '@/features/storefront/types/checkout.types'
import { METHOD_META } from '@/features/stores/constants/branch-payment-methods.constants'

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
        <StorefrontText size="xs" muted className="text-sm">{t('payment.selectBranchFirst')}</StorefrontText>
      ) : methodsLoading ? (
        <div className="space-y-2">
          <StorefrontSkeleton className="h-14 w-full" />
          <StorefrontSkeleton className="h-14 w-full" />
        </div>
      ) : paymentMethods.length === 0 ? (
        <StorefrontText size="xs" muted className="text-sm">{t('payment.noMethods')}</StorefrontText>
      ) : (
        <div className="space-y-2">
          {paymentMethods.map((method) => {
            const isSelected = selectedPaymentMethodId === method.id
            // Reuse the same icon set (incl. the real MercadoPago logo) as the
            // branch payment-methods editor, so admin and storefront match.
            const { Icon: MethodIcon, className: methodIconClassName } =
              METHOD_META[method.type as OrderPaymentMethod] ?? METHOD_META[OrderPaymentMethod.OTHER]

            return (
              <StorefrontSelectableCard key={method.id} selected={isSelected} onClick={() => onSelect(method.id)}>
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md"
                  style={{ backgroundColor: 'color-mix(in srgb, var(--sf-text) 6%, var(--sf-bg))' }}
                >
                  <MethodIcon className={`h-4 w-4 ${methodIconClassName}`} />
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-medium">
                  {getMethodDisplayName(method.type, method.label, method.customKey)}
                </span>
                {isSelected && <CheckCircle2 className="h-5 w-5 shrink-0" style={{ color: STOREFRONT_PRIMARY_COLOR }} />}
              </StorefrontSelectableCard>
            )
          })}
        </div>
      )}
    </div>
  )
}
