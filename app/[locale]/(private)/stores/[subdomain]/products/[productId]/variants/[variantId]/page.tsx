import { Tag } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { requireAuth } from '@/features/auth/utils';
import { ContainerInner } from '@/features/global/components/container';
import { ExpiryPermissionsProvider } from '@/features/product-expiry/components/expiry-permissions-provider';
import { getExpiryPermissions } from '@/features/product-expiry/utils/get-expiry-permissions';
import { getVariantAdminDetailAction } from '@/features/products/actions/get-variant-admin-detail.action';
import { VariantAdminDetailSkeleton } from '@/features/products/components/admin-detail/skeletons/variant-admin-detail-skeleton';
import { VariantAdminDetailLayout } from '@/features/products/components/admin-detail/variant-admin-detail-layout';
import { PRODUCT_METADATA_MESSAGES } from '@/features/products/constants';
import type { ProductVariantAdminDetailPageProps } from '@/features/products/types/components';
import { StoreDetailPageHeader } from '@/features/stores/components/store-detail-page-header';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';

import type { Metadata } from 'next';

export async function generateMetadata({
  params,
}: ProductVariantAdminDetailPageProps): Promise<Metadata> {
  const { variantId, subdomain } = await params;
  const t = await getTranslations();

  const result = await getVariantAdminDetailAction(variantId, subdomain);
  return { title: result.payload?.sku ?? t(PRODUCT_METADATA_MESSAGES.VARIANT_TITLE_FALLBACK) };
}

/**
 * Admin Variant Detail Page
 *
 * Minimal view for a single product variant:
 * - Back link to parent product
 * - Variant label + SKU + barcode
 * - Total stock with status
 * - Per-branch stock breakdown
 * - Parent product reference with link
 *
 * Security: auth + store ownership verified inside the action/service.
 */
export default async function ProductVariantAdminDetailPage({ params }: ProductVariantAdminDetailPageProps) {
  const { subdomain, productId, variantId, locale } = await params;

  const tStore = await getTranslations('store.storePageHeader');

  const { dbUser } = await requireAuth();
  const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);
  const isOwnerOrAdmin = accessContext
    ? accessContext.isOwner || accessContext.permissions.can_approve_batch_adjustments
    : false;

  const variantResult = await getVariantAdminDetailAction(variantId, subdomain);
  const variantSku = variantResult.payload?.sku ?? tStore('variantDetail');
  const title = tStore('variantTitle', { sku: variantSku });

  const storeBase = `/${locale}/stores/${subdomain}`;

  return (
    <ContainerInner className="grow pb-16">
      <ExpiryPermissionsProvider {...getExpiryPermissions(accessContext)} currentUserId={dbUser.id}>
        <Suspense fallback={<VariantAdminDetailSkeleton />}>
          <div className="flex flex-col">
            <StoreDetailPageHeader
              locale={locale}
              subdomain={subdomain}
              title={title}
              icon={<Tag className="size-4" />}
              additionalCrumbs={[
                { label: tStore('products'), href: `${storeBase}/products` },
                { label: tStore('productDetail'), href: `${storeBase}/products/${productId}` },
                { label: tStore('variantDetail') },
              ]}
            />
            <VariantAdminDetailLayout
              variantId={variantId}
              productId={productId}
              subdomain={subdomain}
              isOwnerOrAdmin={isOwnerOrAdmin}
            />
          </div>
        </Suspense>
      </ExpiryPermissionsProvider>
    </ContainerInner>
  );
}
