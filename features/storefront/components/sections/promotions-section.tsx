/**
 * Storefront Promotions Section
 *
 * Shows the store's currently running promotions (SaleEvent, scoped to
 * ACTIVE + within date range) as cards. Renders a clear "no promotions
 * yet" placeholder instead of hiding the section entirely when the store
 * has none running — shoppers should know the store runs promotions even
 * when none are live right now.
 */

import { Tag } from 'lucide-react';
import { getLocale, getTranslations } from 'next-intl/server';

import { formatNumber } from '@/features/global/utils/format-currency';
import { getActivePromotionsForStorefrontAction } from '@/features/sale-events/actions';
import { SaleEventDiscountType } from '@/features/sale-events/types';
import { SectionReveal } from '@/features/storefront/components/sections/section-reveal';
import { StorefrontCard, StorefrontCardHeader } from '@/features/storefront/components/ui/storefront-card';
import { StorefrontContainer } from '@/features/storefront/components/ui/storefront-container';
import { StorefrontText } from '@/features/storefront/components/ui/storefront-text';
import { StorefrontTitle } from '@/features/storefront/components/ui/storefront-title';
import { STOREFRONT_BORDER_COLOR, STOREFRONT_MUTED_TEXT_COLOR } from '@/features/storefront/constants/storefront-ui.constants';
import type { PromotionsSectionProps } from '@/features/storefront/types/storefront.types';

export async function PromotionsSection({ storeId, settings }: PromotionsSectionProps) {
    const t = await getTranslations('storefront.promotions');
    const locale = await getLocale();
    const heading = settings.title ?? t('heading');

    const result = await getActivePromotionsForStorefrontAction(storeId);
    const promotions = result.payload ?? [];

    const dateFormatter = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' });

    return (
        <section>
            <SectionReveal>
                <StorefrontContainer innerClassName="py-12">
                    <StorefrontTitle
                        size="lg"
                        className="mb-6 text-balance"
                    >
                        {heading}
                    </StorefrontTitle>

                    {promotions.length === 0 ? (
                        <div
                            className="flex flex-col items-center gap-2 border py-16 text-center"
                            style={{
                                borderColor: STOREFRONT_BORDER_COLOR,
                                borderRadius: 'var(--sf-radius)',
                            }}
                        >
                            <Tag className="h-6 w-6" style={{ color: STOREFRONT_MUTED_TEXT_COLOR }} />
                            <StorefrontText size="xs" className="text-base font-medium">
                                {t('emptyTitle')}
                            </StorefrontText>
                            <p className="text-sm" style={{ color: STOREFRONT_MUTED_TEXT_COLOR }}>
                                {t('emptyDescription')}
                            </p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            {promotions.map((promo) => {
                                const discountLabel =
                                    promo.discountType === SaleEventDiscountType.PERCENTAGE
                                        ? t('percentageOff', { value: promo.value })
                                        : promo.discountType === SaleEventDiscountType.COMBO_PRICE
                                            ? t('comboPrice', { value: formatNumber(promo.value) })
                                            : t('fixedPrice', { value: formatNumber(promo.value) });

                                return (
                                    <StorefrontCard key={promo.id} className="gap-0 py-0">
                                        <StorefrontCardHeader className="px-3 py-2.5">
                                            <span
                                                className="inline-block w-fit rounded-full px-2.5 py-1 text-xs font-semibold"
                                                style={{
                                                    backgroundColor: 'color-mix(in srgb, var(--sf-primary) 15%, transparent)',
                                                    color: 'var(--sf-primary)',
                                                }}
                                            >
                                                {discountLabel}
                                            </span>
                                            <div className="mt-2 flex flex-col gap-1">
                                                <span className="text-sm font-medium" style={{ color: 'var(--sf-text)' }}>
                                                    {promo.name}
                                                </span>
                                                <span className="text-xs" style={{ color: STOREFRONT_MUTED_TEXT_COLOR }}>
                                                    {promo.endAt
                                                        ? t('validUntil', { date: dateFormatter.format(new Date(promo.endAt)) })
                                                        : t('ongoing')}
                                                </span>
                                                <span className="text-xs" style={{ color: STOREFRONT_MUTED_TEXT_COLOR }}>
                                                    {promo.combinable ? t('combinable') : t('notCombinable')}
                                                </span>
                                            </div>
                                        </StorefrontCardHeader>
                                    </StorefrontCard>
                                );
                            })}
                        </div>
                    )}
                </StorefrontContainer>
            </SectionReveal>
        </section>
    );
}
