/**
 * Storefront Featured Products Section
 *
 * Displays a grid of featured (isFeatured=true) active products.
 * Fetches its own data — works as an async Server Component.
 */

import { getTranslations } from 'next-intl/server';

import { getProductsAction } from '@/features/products/actions';
import { PRODUCT_STATUS_ACTIVE } from '@/features/products/constants';
import { SectionReveal } from '@/features/storefront/components/sections/section-reveal';
import { StorefrontProductGrid } from '@/features/storefront/components/storefront-product-grid';
import { StorefrontContainer } from '@/features/storefront/components/ui/storefront-container';
import { StorefrontLink } from '@/features/storefront/components/ui/storefront-link';
import { StorefrontTitle } from '@/features/storefront/components/ui/storefront-title';
import { FEATURED_PRODUCTS_MAX_CARDS } from '@/features/storefront/constants/sections.constants';
import { STOREFRONT_PRIMARY_COLOR } from '@/features/storefront/constants/storefront-ui.constants';
import { withEventPrices } from '@/features/storefront/services/with-event-prices.service';
import { withSellableStock } from '@/features/storefront/services/with-sellable-stock.service';
import type { FeaturedProductsSectionProps } from '@/features/storefront/types/storefront.types';
import { mapProductsToStorefront } from '@/features/storefront/utils/mapping';

export async function FeaturedProductsSection({
    storeId,
    storeSubdomain,
    settings,
}: FeaturedProductsSectionProps) {
    const t = await getTranslations('storefront.featuredProducts');
    const title = settings.title;
    const maxItems = settings.maxItems;

    let productsResult = await getProductsAction({
        storeId,
        status: PRODUCT_STATUS_ACTIVE,
        isFeatured: true,
        pageSize: maxItems,
        sortBy: 'createdAt',
        sortOrder: 'desc',
        page: 1,
    });

    // Fall back to the latest active products when the store has none marked
    // as featured yet, so the section never shows an empty state over a real catalog.
    let usedFeaturedFilter = true;
    if ((productsResult.payload?.data ?? []).length === 0) {
        usedFeaturedFilter = false;
        productsResult = await getProductsAction({
            storeId,
            status: PRODUCT_STATUS_ACTIVE,
            pageSize: maxItems,
            sortBy: 'createdAt',
            sortOrder: 'desc',
            page: 1,
        });
    }

    const products = productsResult.payload?.data ?? [];
    const storefrontProducts = await withSellableStock(await withEventPrices(mapProductsToStorefront(products), storeId), storeId);
    const heading =
        title ?? (usedFeaturedFilter && products.length > 0 ? t('headingFeatured') : t('headingLatest'));

    return (
        <section>
            <SectionReveal>
                <StorefrontContainer innerClassName="py-12">
                    <div className="mb-6 flex items-center justify-between gap-4">
                        <StorefrontTitle
                            size="lg"
                            className="mb-0 text-balance"
                        >
                            {heading}
                        </StorefrontTitle>
                        {products.length > 0 && (
                            <StorefrontLink
                                href={`/s/${storeSubdomain}/products`}
                                className="shrink-0 underline"
                                style={{ color: STOREFRONT_PRIMARY_COLOR }}
                            >
                                {t('viewAll')}
                            </StorefrontLink>
                        )}
                    </div>
                    <StorefrontProductGrid
                        products={storefrontProducts}
                        storeSubdomain={storeSubdomain}
                        emptyMessage={t('comingSoon')}
                        maxCards={FEATURED_PRODUCTS_MAX_CARDS}
                    />
                </StorefrontContainer>
            </SectionReveal>
        </section>
    );
}
