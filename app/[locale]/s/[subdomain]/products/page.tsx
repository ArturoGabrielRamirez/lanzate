/**
 * Storefront Product Listing Page
 *
 * Public product catalog for a store accessed via subdomain.
 * Reads search/sort/page from URL searchParams (set by nuqs client container),
 * fetches products on the server, and passes data to the client container.
 * The shell (header + footer + CSS theme) is provided by layout.tsx.
 *
 * Route: /[locale]/s/[subdomain]/products
 * Accessed as: mystore.localhost:3000/products (proxy rewrites)
 *
 * Architecture:
 * - Server Component: reads searchParams, fetches, renders
 * - StorefrontProductListContainer: "use client" nuqs state management
 * - No prop-drilling of callbacks — server re-fetches on URL change
 * - ISR with 1-hour revalidation
 */

import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { Container } from '@/features/global/components/container';
import { Text } from '@/features/global/components/typography/text/text';
import { Title } from '@/features/global/components/typography/title/title';
import { getProductFacetsAction, getProductsAction } from '@/features/products/actions';
import { PRODUCT_DEFAULT_SORT, PRODUCT_STATUS_ACTIVE } from '@/features/products/constants';
import { StorefrontProductListContainer } from '@/features/storefront/components';
import { STOREFRONT_PAGE_SIZE } from '@/features/storefront/constants';
import { withEventPrices } from '@/features/storefront/services/with-event-prices.service';
import { withSellableStock } from '@/features/storefront/services/with-sellable-stock.service';
import { type ProductListingPageProps } from '@/features/storefront/types/storefront.types';
import { mapProductsToStorefront, parseAttrsParam } from '@/features/storefront/utils';
import { getStorePublicDataAction } from '@/features/stores/actions';

import type { Metadata } from 'next';

// ISR backstop (M28): campaign and product changes regenerate the store on demand, and stock is read live (M25)
export const revalidate = 600;

export async function generateMetadata({
  params,
}: ProductListingPageProps): Promise<Metadata> {
  const { subdomain } = await params;
  const t = await getTranslations('storefront');
  const result = await getStorePublicDataAction(subdomain);

  if (result.hasError || !result.payload) {
    return { title: t('meta.storeNotFound'), robots: { index: false, follow: false } };
  }

  const { store } = result.payload;

  return {
    title: t('products.metaTitle'),
    description: t('products.metaDesc', { name: store.name }),
    openGraph: {
      title: t('products.metaTitle'),
      description: t('products.metaDesc', { name: store.name }),
      type: 'website',
    },
    robots: { index: true, follow: true },
  };
}

export default async function StorefrontProductsPage({
  params,
  searchParams,
}: ProductListingPageProps) {
  const { subdomain } = await params;
  const { search, sort, page, attrs } = await searchParams;
  const t = await getTranslations('storefront');

  const storeResult = await getStorePublicDataAction(subdomain);

  if (storeResult.hasError || !storeResult.payload) {
    notFound();
  }

  const { store } = storeResult.payload;

  // Parse sort into sortBy + sortOrder
  const sortParts = sort?.split('-') ?? [];
  const sortBy = (sortParts[0] as 'name' | 'createdAt' | 'updatedAt') ?? 'createdAt';
  const sortOrder = (sortParts[1] as 'asc' | 'desc') ?? 'desc';
  const currentPage = page ? Math.max(1, parseInt(page, 10)) : 1;
  const attributes = parseAttrsParam(attrs);

  // Fetch the paginated listing and its filter-sidebar facets in parallel —
  // two independent server-side calls, no added client-visible round trip.
  const [productsResult, facetsResult] = await Promise.all([
    getProductsAction({
      storeId: store.id,
      status: PRODUCT_STATUS_ACTIVE,
      search: search ?? undefined,
      sortBy,
      sortOrder,
      page: currentPage,
      pageSize: STOREFRONT_PAGE_SIZE,
      attributes,
    }),
    getProductFacetsAction({
      storeId: store.id,
      status: PRODUCT_STATUS_ACTIVE,
      search: search ?? undefined,
      attributes,
    }),
  ]);

  const products = productsResult.payload?.data ?? [];
  const totalPages = productsResult.payload?.totalPages ?? 1;
  const totalCount = productsResult.payload?.total ?? 0;
  const facets = facetsResult.payload ?? [];
  const storefrontProducts = await withSellableStock(await withEventPrices(mapProductsToStorefront(products), store.id), store.id);

  return (
    <Container as="main" className="flex-1" innerClassName="py-10">
      <div className="mb-8">
        <Title
          size="lg"
          className="border-none pb-0"
          style={{ color: 'var(--sf-text)' }}
        >
          {t('products.heading')}
        </Title>
        <Text
          className="mt-1"
          style={{ color: 'color-mix(in srgb, var(--sf-text) 65%, transparent)' }}
        >
          {store.name}
        </Text>
      </div>

      {/* Client container handles search/sort/pagination/filters via nuqs */}
      <StorefrontProductListContainer
        initialProducts={storefrontProducts}
        totalPages={totalPages}
        totalCount={totalCount}
        storeSubdomain={subdomain}
        initialSearch={search ?? ''}
        initialSort={sort ?? PRODUCT_DEFAULT_SORT}
        initialPage={currentPage}
        facets={facets}
        initialAttrs={attributes}
      />
    </Container>
  );
}
