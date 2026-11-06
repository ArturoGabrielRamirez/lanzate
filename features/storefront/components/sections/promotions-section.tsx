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

import { BaseCard, BaseCardHeader } from '@/features/global/components/base-card/base-card';
import { Container } from '@/features/global/components/container';
import { Title } from '@/features/global/components/typography/title/title';
import { formatNumber } from '@/features/global/utils/format-currency';
import { getActivePromotionsForStorefrontAction } from '@/features/sale-events/actions';
import { SaleEventDiscountType } from '@/features/sale-events/types';
import { SectionReveal } from '@/features/storefront/components/sections/section-reveal';
import type { PromotionsSectionProps } from '@/features/storefront/types/storefront.types';

const MUTED_TEXT = 'color-mix(in srgb, var(--sf-text) 60%, transparent)';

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
                <Container innerClassName="py-12">
                    <Title
                        size="lg"
                        style={{ color: 'var(--sf-text)' }}
                        className="border-none mb-6 pb-0 text-balance"
                    >
                        {heading}
                    </Title>

                    {promotions.length === 0 ? (
                        <div
                            className="flex flex-col items-center gap-2 border py-16 text-center"
                            style={{
                                borderColor: 'color-mix(in srgb, var(--sf-text) 12%, transparent)',
                                borderRadius: 'var(--sf-radius)',
                            }}
                        >
                            <Tag className="h-6 w-6" style={{ color: MUTED_TEXT }} />
                            <p className="text-base font-medium" style={{ color: 'var(--sf-text)' }}>
                                {t('emptyTitle')}
                            </p>
                            <p className="text-sm" style={{ color: MUTED_TEXT }}>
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
                                    <BaseCard
                                        key={promo.id}
                                        hover="none"
                                        size="sm"
                                        style={{
                                            borderRadius: 'var(--sf-radius)',
                                            backgroundColor: 'var(--sf-bg)',
                                            borderColor: 'color-mix(in srgb, var(--sf-text) 12%, transparent)',
                                        } as React.CSSProperties}
                                    >
                                        <BaseCardHeader
                                            title={
                                                <span
                                                    className="inline-block rounded-full px-2.5 py-1 text-xs font-semibold"
                                                    style={{
                                                        backgroundColor: 'color-mix(in srgb, var(--sf-primary) 15%, transparent)',
                                                        color: 'var(--sf-primary)',
                                                    }}
                                                >
                                                    {discountLabel}
                                                </span>
                                            }
                                            description={
                                                <div className="mt-2 flex flex-col gap-1">
                                                    <span className="text-sm font-medium" style={{ color: 'var(--sf-text)' }}>
                                                        {promo.name}
                                                    </span>
                                                    <span className="text-xs" style={{ color: MUTED_TEXT }}>
                                                        {promo.endAt
                                                            ? t('validUntil', { date: dateFormatter.format(new Date(promo.endAt)) })
                                                            : t('ongoing')}
                                                    </span>
                                                    <span className="text-xs" style={{ color: MUTED_TEXT }}>
                                                        {promo.combinable ? t('combinable') : t('notCombinable')}
                                                    </span>
                                                </div>
                                            }
                                        />
                                    </BaseCard>
                                );
                            })}
                        </div>
                    )}
                </Container>
            </SectionReveal>
        </section>
    );
}
