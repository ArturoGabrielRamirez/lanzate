'use client';

import Image from 'next/image';
import { useTranslations } from 'next-intl';

import {
    BaseCard,
    BaseCardHeader,
} from '@/features/global/components/base-card/base-card';
import { formatNumber } from '@/features/global/utils/format-currency';
import type { StorefrontVariantCardProps } from '@/features/storefront/types/storefront.types';
import { Link } from '@/i18n/navigation';

export function StorefrontVariantCard({
    card,
    storeSubdomain,
}: StorefrontVariantCardProps) {
    const t = useTranslations('storefront.product');

    const price = Number(card.price);
    const hasEventPrice = card.activeEventPrice != null;
    const hasPromo = card.promotionalPrice != null && Number(card.promotionalPrice) < price;

    const priceOptions = { minimumFractionDigits: 2 };
    const displayPrice = hasEventPrice
        ? `$${formatNumber(card.activeEventPrice!, priceOptions)}`
        : hasPromo
            ? `$${formatNumber(Number(card.promotionalPrice), priceOptions)}`
            : Number.isFinite(price)
                ? `$${formatNumber(price, priceOptions)}`
                : t('noPrice');

    // Original price shown struck-through whenever a lower price (event or
    // promo) is active — same "cheaper price wins" display rule as the
    // detail page's ProductAddToCartSection.
    const showOriginalPrice = hasEventPrice || hasPromo;

    return (
        <Link
            href={`/s/${storeSubdomain}/products/${card.productSlug}?variant=${card.variantId}`}
            className="group block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-xl"
            style={{ borderRadius: 'var(--sf-radius)' }}
        >
            <BaseCard
                layout="column"
                hover="none"
                size="sm"
                className="h-full overflow-hidden transition-shadow hover:shadow-md"
                style={{
                    borderRadius: 'var(--sf-radius)',
                    backgroundColor: 'var(--sf-bg)',
                    borderColor: 'color-mix(in srgb, var(--sf-text) 12%, transparent)',
                } as React.CSSProperties}
            >
                {/* Variant image */}
                <div
                    className="relative aspect-square w-full overflow-hidden"
                    style={{ backgroundColor: 'color-mix(in srgb, var(--sf-text) 6%, var(--sf-bg))' }}
                >
                    {card.imageUrl ? (
                        <Image
                            src={card.imageUrl}
                            alt={card.imageAlt ?? card.productName}
                            fill
                            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                            className="object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                    ) : (
                        <div className="flex h-full w-full items-center justify-center">
                            <span
                                className="text-4xl font-bold"
                                style={{ color: 'color-mix(in srgb, var(--sf-text) 25%, transparent)' }}
                            >
                                {card.productName.charAt(0).toUpperCase()}
                            </span>
                        </div>
                    )}

                    {/* Badges overlay — event badge, isNew, isOnSale, out of stock */}
                    {/* "Agotado" coexists with the other badges (e.g. a sold-out
                        variant can still show "Nuevo"/"Oferta") rather than hiding
                        them — availability and promotional status are independent
                        facts. Listed first so it reads as the most important signal. */}
                    {(card.isOutOfStock || card.isNew || card.isOnSale || hasEventPrice) && (
                        <div className="absolute left-2 top-2 flex flex-col gap-1">
                            {card.isOutOfStock && (
                                <span className="rounded-full bg-neutral-700 px-2 py-0.5 text-xs font-semibold text-white shadow-sm">
                                    {t('outOfStockBadge')}
                                </span>
                            )}
                            {hasEventPrice && card.activeEventName && (
                                <span className="rounded-full bg-orange-500 px-2 py-0.5 text-xs font-semibold text-white shadow-sm">
                                    {t('promoBadge', { name: card.activeEventName })}
                                </span>
                            )}
                            {card.isNew && (
                                <span className="rounded-full bg-blue-500 px-2 py-0.5 text-xs font-semibold text-white shadow-sm">
                                    {t('newBadge')}
                                </span>
                            )}
                            {card.isOnSale && !hasEventPrice && (
                                <span className="rounded-full bg-red-500 px-2 py-0.5 text-xs font-semibold text-white shadow-sm">
                                    {t('saleBadge')}
                                </span>
                            )}
                        </div>
                    )}
                </div>

                {/* Card content: name + attribute label + price */}
                <BaseCardHeader
                    title={
                        <span
                            className="line-clamp-2 text-sm font-medium leading-snug"
                            style={{ color: 'var(--sf-text)' }}
                        >
                            {card.productName}
                        </span>
                    }
                    description={
                        <div className="flex flex-col gap-0.5">
                            {card.attributeLabel && (
                                <span
                                    className="text-xs"
                                    style={{ color: 'color-mix(in srgb, var(--sf-text) 55%, transparent)' }}
                                >
                                    {card.attributeLabel}
                                </span>
                            )}
                            {showOriginalPrice && (
                                <span
                                    className="text-xs line-through"
                                    style={{ color: 'color-mix(in srgb, var(--sf-text) 55%, transparent)' }}
                                    aria-label={t('originalPrice', { price: `$${formatNumber(price, priceOptions)}` })}
                                >
                                    ${formatNumber(price, priceOptions)}
                                </span>
                            )}
                            <span
                                className="text-sm font-semibold"
                                style={{
                                    color: hasEventPrice ? 'var(--sf-primary)' : hasPromo ? '#ef4444' : 'var(--sf-primary)',
                                }}
                            >
                                {displayPrice}
                            </span>
                        </div>
                    }
                />
            </BaseCard>
        </Link>
    );
}
