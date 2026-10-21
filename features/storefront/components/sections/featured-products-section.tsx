/**
 * Storefront Featured Products Section
 *
 * Displays a grid of featured (isFeatured=true) active products.
 * Fetches its own data — works as an async Server Component.
 */

import { getTranslations } from 'next-intl/server';

import { Container } from '@/features/global/components/container';
import { Title } from '@/features/global/components/typography/title/title';
import { getProductsAction } from '@/features/products/actions';
import { PRODUCT_STATUS_ACTIVE } from '@/features/products/constants';
import { SectionReveal } from '@/features/storefront/components/sections/section-reveal';
import { StorefrontProductGrid } from '@/features/storefront/components/storefront-product-grid';
import type { FeaturedProductsSectionProps } from '@/features/storefront/types/storefront.types';
import { mapProductsToStorefront } from '@/features/storefront/utils/mapping';
import { Link } from '@/i18n/navigation';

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
    const heading =
        title ?? (usedFeaturedFilter && products.length > 0 ? t('headingFeatured') : t('headingLatest'));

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
                    <StorefrontProductGrid
                        products={mapProductsToStorefront(products)}
                        storeSubdomain={storeSubdomain}
                        emptyMessage={t('comingSoon')}
                    />
                    {products.length > 0 && (
                        <div className="mt-8 text-center">
                            <Link
                                href={`/s/${storeSubdomain}/products`}
                                className="text-sm font-medium underline underline-offset-4"
                                style={{ color: 'var(--sf-primary)' }}
                            >
                                {t('viewAll')}
                            </Link>
                        </div>
                    )}
                </Container>
            </SectionReveal>
        </section>
    );
}
