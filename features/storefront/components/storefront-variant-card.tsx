'use client';

import Image from 'next/image';
import { useTranslations } from 'next-intl';

import { formatNumber } from '@/features/global/utils/format-currency';
import { StorefrontLikeButton } from '@/features/storefront/components/storefront-like-button';
import { StorefrontCard, StorefrontCardHeader } from '@/features/storefront/components/ui/storefront-card';
import { StorefrontLink } from '@/features/storefront/components/ui/storefront-link';
import { STOREFRONT_MUTED_TEXT_STYLE, STOREFRONT_PRIMARY_COLOR } from '@/features/storefront/constants/storefront-ui.constants';
import { useStorefrontTaxRate } from '@/features/storefront/context/storefront-context';
import type { StorefrontVariantCardProps } from '@/features/storefront/types/storefront.types';

export function StorefrontVariantCard({
    card,
    storeSubdomain,
}: StorefrontVariantCardProps) {
    const t = useTranslations('storefront.product');
    // Catalog prices exclude tax; it is added at checkout (same as the POS)
    const taxRate = useStorefrontTaxRate();

    const price = Number(card.price);
    const hasEventPrice = card.activeEventPrice != null;

    const priceOptions = { minimumFractionDigits: 2 };
    const displayPrice = hasEventPrice
        ? `$${formatNumber(card.activeEventPrice!, priceOptions)}`
        : Number.isFinite(price)
            ? `$${formatNumber(price, priceOptions)}`
            : t('noPrice');

    // Original price shown struck-through whenever a sale event price is
    // active — same rule as the detail page's ProductAddToCartSection.
    const showOriginalPrice = hasEventPrice;

    return (
        // The heart is a sibling of the link (a button inside a link is invalid), laid over the image's corner
        <div className="relative">
            <StorefrontLink
                variant="plain"
                href={`/s/${storeSubdomain}/products/${card.productSlug}?variant=${card.variantId}`}
                className="group block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-xl"
                style={{ borderRadius: 'var(--sf-radius)' }}
            >
                <StorefrontCard className="h-full gap-0 overflow-hidden py-0 transition-shadow hover:shadow-md">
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

                        {/* Badges overlay — event badge, isNew, out of stock */}
                        {/* "Agotado" coexists with the other badges (e.g. a sold-out
                            variant can still show "Nuevo" or the event badge) rather than hiding
                            them — availability and promotional status are independent
                            facts. Listed first so it reads as the most important signal. */}
                        {(card.isOutOfStock || card.isNew || hasEventPrice) && (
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
                            </div>
                        )}
                    </div>

                    {/* Card content: name + attribute label + price */}
                    <StorefrontCardHeader className="gap-1 px-3 py-2.5">
                        <span className="line-clamp-2 text-sm font-medium leading-snug">{card.productName}</span>
                        <div className="flex flex-col gap-0.5">
                            {card.attributeLabel && (
                                <span className="text-xs" style={STOREFRONT_MUTED_TEXT_STYLE}>
                                    {card.attributeLabel}
                                </span>
                            )}
                            {showOriginalPrice && (
                                <span
                                    className="text-xs line-through"
                                    style={STOREFRONT_MUTED_TEXT_STYLE}
                                    aria-label={t('originalPrice', { price: `$${formatNumber(price, priceOptions)}` })}
                                >
                                    ${formatNumber(price, priceOptions)}
                                </span>
                            )}
                            <span className="text-sm font-semibold" style={{ color: STOREFRONT_PRIMARY_COLOR }}>
                                {displayPrice}
                            </span>
                            {taxRate > 0 && (
                                <span className="text-xs" style={STOREFRONT_MUTED_TEXT_STYLE}>
                                    {t('plusTax')}
                                </span>
                            )}
                        </div>
                    </StorefrontCardHeader>
                </StorefrontCard>
            </StorefrontLink>
            <StorefrontLikeButton
                kind="variant"
                variantId={card.variantId}
                className="absolute right-2 top-2 rounded-full backdrop-blur-sm"
                style={{ backgroundColor: 'color-mix(in srgb, var(--sf-bg) 80%, transparent)' }}
            />
        </div>
    );
}
