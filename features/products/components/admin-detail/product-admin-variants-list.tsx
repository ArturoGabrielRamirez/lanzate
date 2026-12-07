'use client';

import { Package, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/features/global/components/button/button';
import { DetailListSection } from '@/features/global/components/detail-list-section';
import { EmptyState } from '@/features/global/components/empty-state/empty-state';
import { VariantCardRow } from '@/features/products/components/admin-detail/variant-card-row';
import { VariantListColumnHeader } from '@/features/products/components/admin-detail/variant-list-column-header';
import { EditProductForm } from '@/features/products/components/edit-form/edit-product-form';
import { PRODUCT_CARD_ROW_MESSAGES, PRODUCT_FORM_STEPS } from '@/features/products/constants';
import type { ProductAdminVariantsListProps } from '@/features/products/types/components';

/**
 * ProductAdminVariantsList
 *
 * Displays the variants of a product as the same industrial table as the products list
 * (DetailListSection + IndustrialTableRow).
 */
export function ProductAdminVariantsList({ variants, storeId, productId, subdomain, excludeVariantId, canDelete, canEdit, canManageStock }: ProductAdminVariantsListProps) {
  const t = useTranslations();

  const displayedVariants = excludeVariantId
    ? variants.filter((v) => v.id !== excludeVariantId)
    : variants;
  const totalCount = variants.length;

  // "Agregar variante" is only for a product that already has options (a simple product has no
  // variants to add to) and for who can edit it; the variant detail page lists the others, no button there
  const canAddVariant = !!canEdit && !excludeVariantId && variants.some((v) => v.attributeValues.length > 0);

  return (
    <DetailListSection
      icon={<Package />}
      title={t(PRODUCT_CARD_ROW_MESSAGES.VARIANTS_TITLE)}
      count={displayedVariants.length}
      action={
        canAddVariant ? (
          // Opens the form on the variants step with the "Nueva variante" panel already open
          <EditProductForm
            productId={productId}
            storeId={storeId}
            subdomain={subdomain}
            canManageStock={!!canManageStock}
            section={PRODUCT_FORM_STEPS.OPTIONS_VARIANTS}
            openAddVariant
            trigger={
              <Button type="button" variant="outline" size="sm" startIcon={<Plus className="size-4" />}>
                {t('products.create.steps.optionsVariants.addVariant')}
              </Button>
            }
          />
        ) : undefined
      }
      header={<VariantListColumnHeader />}
      isEmpty={displayedVariants.length === 0}
      emptyState={
        <EmptyState
          size="compact"
          rounded="control"
          icon={<Package className="h-4 w-4" />}
          title={t(PRODUCT_CARD_ROW_MESSAGES.NO_VARIANTS)}
        />
      }
    >
      {displayedVariants.map((variant) => (
        <VariantCardRow
          key={variant.id}
          variant={variant}
          storeId={storeId}
          productId={productId}
          subdomain={subdomain}
          isLastVariant={totalCount === 1}
          canDelete={canDelete}
          canEdit={canEdit}
          canManageStock={canManageStock}
        />
      ))}
    </DetailListSection>
  );
}
