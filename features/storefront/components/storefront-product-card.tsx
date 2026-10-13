'use client';

import Image from 'next/image';
import { useTranslations } from 'next-intl';

import {
    BaseCard,
    BaseCardHeader,
} from '@/features/global/components/base-card/base-card';
import { formatNumber } from '@/features/global/utils/format-currency';
import type { StorefrontProductCardProps } from '@/features/storefront/types/storefront.types';
import { Link } from '@/i18n/navigation';

export function StorefrontProductCard({
    product,
    storeSubdomain,
}: StorefrontProductCardProps) {
    const t = useTranslations('storefront.product');

    // Resolve the display image (prefer primary, fallback to first)
    const displayImage =
        product.images?.find((img) => img.isPrimary) ?? product.images?.[0];

    // Calculate "starting at" price from lowest variant price
    const prices = product.variants?.map((v) => Number(v.price)).filter(Boolean) ?? [];
    const lowestPrice = prices.length > 0 ? Math.min(...prices) : null;

    // Resolve the active event price — prefer lowestEventPrice on product, else derive from variants
    const eventPrice = product.lowestEventPrice
        ?? (product.variants?.reduce<number | null>((acc, v) => {
            if (v.activeEventPrice == null) return acc;
            return acc === null ? v.activeEventPrice : Math.min(acc, v.activeEventPrice);
        }, null) ?? null);

    const eventName = product.lowestEventName
        ?? (product.variants?.find((v) => v.activeEventName != null)?.activeEventName ?? null);

    // Check if any variant has an active promotional price (isOnSale badge logic)
    const hasPromo = product.variants?.some(
        (v) => v.promotionalPrice && Number(v.promotionalPrice) < Number(v.price)
    );

    // Show event price when available, else fall back to base price
    const hasEventPrice = eventPrice !== null && eventPrice !== undefined;

    const priceOptions = { minimumFractionDigits: 2 };
    const displayPrice = hasEventPrice
        ? `${t('startingAt')} $${formatNumber(eventPrice!, priceOptions)}`
        : lowestPrice !== null
            ? `${t('startingAt')} $${formatNumber(lowestPrice, priceOptions)}`
            : t('noPrice');

    return (
        <Link
            href={`/s/${storeSubdomain}/products/${product.slug}`}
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
                {/* Product image */}
                <div
                    className="relative aspect-square w-full overflow-hidden"
                    style={{ backgroundColor: 'color-mix(in srgb, var(--sf-text) 6%, var(--sf-bg))' }}
                >
                    {displayImage ? (
                        <Image
                            src={displayImage.url}
                            alt={displayImage.altText ?? product.name}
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
                                {product.name.charAt(0).toUpperCase()}
                            </span>
                        </div>
                    )}

                    {/* Badges overlay — event badge, isNew, isOnSale, out of stock */}
                    {/* "Agotado" coexists with the other badges (e.g. a sold-out product can
                        still show "Nuevo"/"Oferta") rather than hiding them — availability and
                        promotional status are independent facts about the product. It's listed
                        first so it reads as the most important signal to a shopper. */}
                    {(product.isOutOfStock || product.isNew || product.isOnSale || hasEventPrice) && (
                        <div className="absolute left-2 top-2 flex flex-col gap-1">
                            {product.isOutOfStock && (
                                <span className="rounded-full bg-neutral-700 px-2 py-0.5 text-xs font-semibold text-white shadow-sm">
                                    {t('outOfStockBadge')}
                                </span>
                            )}
                            {hasEventPrice && eventName && (
                                <span className="rounded-full bg-orange-500 px-2 py-0.5 text-xs font-semibold text-white shadow-sm">
                                    {t('promoBadge', { name: eventName })}
                                </span>
                            )}
                            {product.isNew && (
                                <span className="rounded-full bg-blue-500 px-2 py-0.5 text-xs font-semibold text-white shadow-sm">
                                    {t('newBadge')}
                                </span>
                            )}
                            {product.isOnSale && !hasEventPrice && (
                                <span className="rounded-full bg-red-500 px-2 py-0.5 text-xs font-semibold text-white shadow-sm">
                                    {t('saleBadge')}
                                </span>
                            )}
                        </div>
                    )}
                </div>

                {/* Card content: name + price */}
                <BaseCardHeader
                    title={
                        <span
                            className="line-clamp-2 text-sm font-medium leading-snug"
                            style={{ color: 'var(--sf-text)' }}
                        >
                            {product.name}
                        </span>
                    }
                    description={
                        <div className="flex flex-col gap-0.5">
                            {/* Original price with line-through when event price active */}
                            {hasEventPrice && lowestPrice !== null && (
                                <span
                                    className="text-xs line-through"
                                    style={{ color: 'color-mix(in srgb, var(--sf-text) 55%, transparent)' }}
                                    aria-label={t('originalPrice', { price: `$${formatNumber(lowestPrice, priceOptions)}` })}
                                >
                                    ${formatNumber(lowestPrice, priceOptions)}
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
