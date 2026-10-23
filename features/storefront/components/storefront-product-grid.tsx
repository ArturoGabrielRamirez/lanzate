/**
 * Storefront Product Grid Component
 *
 * Responsive grid layout for product cards in the public storefront.
 * Server Component — no interactivity.
 */

import { StorefrontVariantCard } from '@/features/storefront/components/storefront-variant-card';
import type { StorefrontProductGridProps } from '@/features/storefront/types/storefront.types';
import { flattenToVariantCards } from '@/features/storefront/utils/mapping';

export function StorefrontProductGrid({
    products,
    storeSubdomain,
    emptyMessage = '',
    maxCards,
}: StorefrontProductGridProps) {
    // Sliced AFTER flattening — capping `products` before flattening wouldn't
    // bound the card count, since a single product can expand into several
    // variant cards on its own.
    const allCards = flattenToVariantCards(products);
    const cards = maxCards !== undefined ? allCards.slice(0, maxCards) : allCards;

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
