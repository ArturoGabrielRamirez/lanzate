'use client';

/**
 * Storefront Product Grid Component
 *
 * Responsive grid layout for product cards in the public storefront.
 * The page is cached, so the "Sin stock" badges arrive from the server and
 * are refreshed with one live read on mount (M25) — skipped in the editor's
 * preview, whose products are mock data.
 */

import { StorefrontVariantCard } from '@/features/storefront/components/storefront-variant-card';
import { useLiveStorefrontAvailability } from '@/features/storefront/hooks/use-live-storefront-availability';
import type { StorefrontProductGridProps } from '@/features/storefront/types/storefront.types';
import { isStorefrontOutOfStock } from '@/features/storefront/utils/aggregate-storefront-availability';
import { flattenToVariantCards } from '@/features/storefront/utils/mapping';

const NO_AVAILABILITY = {};

export function StorefrontProductGrid({
    products,
    storeSubdomain,
    emptyMessage = '',
    maxCards,
    liveStock = true,
}: StorefrontProductGridProps) {
    // Sliced AFTER flattening — capping `products` before flattening wouldn't
    // bound the card count, since a single product can expand into several
    // variant cards on its own.
    const allCards = flattenToVariantCards(products);
    const cachedCards = maxCards !== undefined ? allCards.slice(0, maxCards) : allCards;

    const variantIds = liveStock ? cachedCards.map((card) => card.variantId) : [];
    const { availability } = useLiveStorefrontAvailability(storeSubdomain, variantIds, NO_AVAILABILITY);
    const cards = cachedCards.map((card) =>
        card.variantId in availability
            ? { ...card, isOutOfStock: isStorefrontOutOfStock(availability[card.variantId]) }
            : card,
    );

    if (cards.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center py-16 text-center">
                <p
                    className="text-base"
                    style={{ color: 'color-mix(in srgb, var(--sf-text) 55%, transparent)' }}
                >
                    {emptyMessage}
                </p>
            </div>
        );
    }

    return (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {cards.map((card) => (
                <StorefrontVariantCard
                    key={card.variantId}
                    card={card}
                    storeSubdomain={storeSubdomain}
                />
            ))}
        </div>
    );
}
