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
import { StorefrontProductGrid } from '@/features/storefront/components/storefront-product-grid';
import type { FeaturedProductsSectionProps } from '@/features/storefront/types/storefront.types';
import { Link } from '@/i18n/navigation';

export async function FeaturedProductsSection({
    storeId,
    storeSubdomain,
    settings,
}: FeaturedProductsSectionProps) {
    const t = await getTranslations('storefront.featuredProducts');
    const title = settings.title;
    const maxItems = settings.maxItems;

    const productsResult = await getProductsAction({
        storeId,
        status: PRODUCT_STATUS_ACTIVE,
        isFeatured: true,
        pageSize: maxItems,
        sortBy: 'createdAt',
        sortOrder: 'desc',
        page: 1,
    });

    const products = productsResult.payload?.data ?? [];
    const heading = title ?? (products.length > 0 ? t('headingFeatured') : t('headingLatest'));

    return (
        <section className="animate-in fade-in slide-in-from-bottom-2 duration-700">
            <Container innerClassName="py-12">
                <Title
                    size="lg"
                    style={{ color: 'var(--sf-text)' }}
                    className="border-none mb-6 pb-0"
                >
                    {heading}
                </Title>
                <StorefrontProductGrid
                    products={products.map((p) => ({
                        id: p.id,
                        name: p.name,
                        slug: p.slug,
                        isNew: p.isNew,
                        isOnSale: p.isOnSale,
                        isFeatured: p.isFeatured,
                        images: p.images.map((img) => ({
                            url: img.url,
                            altText: img.altText,
                            isPrimary: img.isPrimary,
                        })),
                        variants: p.variants.map((v) => ({
                            id: v.id,
                            price: v.price.toString(),
                            promotionalPrice: v.promotionalPrice?.toString() ?? null,
                        })),
                    }))}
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
        </section>
    );
}
