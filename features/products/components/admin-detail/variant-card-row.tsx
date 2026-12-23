'use client';

import { Copy, Eye, Package, Pencil, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useOptimistic, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { Avatar } from '@/features/global/components/avatar/avatar';
import {
  BaseCardContent,
  BaseCardFooter,
  BaseCardHeader,
} from '@/features/global/components/base-card';
import { ConfirmDialog } from '@/features/global/components/dialog/confirm-dialog';
import { IndustrialTableRow } from '@/features/global/components/industrial-table';
import { RowActions } from '@/features/global/components/row-actions/row-actions';
import { Text } from '@/features/global/components/typography/text/text';
import { useIsMobile } from '@/features/global/hooks/use-mobile';
import { deleteProductBySubdomainAction } from '@/features/products/actions/delete-product-by-subdomain.action';
import { deleteVariantAction } from '@/features/products/actions/delete-variant.action';
import { VariantPriceInlineEdit } from '@/features/products/components/admin-detail/variant-price-inline-edit';
import { VariantStockAdjust } from '@/features/products/components/admin-detail/variant-stock-adjust';
import { VariantStockDisplay } from '@/features/products/components/admin-detail/variant-stock-display';
import { EditVariantDialog } from '@/features/products/components/variant-form/edit-variant-dialog';
import {
  PRODUCT_CARD_ROW_MESSAGES,
  PRODUCT_ERROR_MESSAGES,
  PRODUCT_LIST_MESSAGES,
  PRODUCT_SUCCESS_MESSAGES,
  VARIANT_DETAIL_MESSAGES,
  VARIANT_ROW_GRID_CLASSNAME,
} from '@/features/products/constants';
import { useDeleteSaleEventNotice, withSaleEventNotice } from '@/features/products/hooks/use-delete-sale-event-notice';
import type { VariantCardRowProps } from '@/features/products/types/components';
import { isSimpleProductVariant } from '@/features/products/utils';
import { Link } from '@/i18n/navigation';

/**
 * VariantCardRow
 *
 * Single variant displayed as an IndustrialTableRow, like the rows of the products list.
 * Columns: Variant name | SKU | Price | Stock | Actions
 *
 * Delete behavior (mirrors variant-detail-actions-card.tsx via isSimpleProductVariant):
 * - isSimple (last variant, no attributes) → "Delete product" (deleteProductBySubdomainAction) → redirect to products list
 * - last variant, has attributes          → "Delete variant" (deleteVariantAction), server converts the product to simple
 * - not the last variant                  → "Delete variant" (deleteVariantAction) → router.refresh()
 */
export function VariantCardRow({ variant, storeId, productId, subdomain, isLastVariant, canDelete = true, canEdit = false, canManageStock = false }: VariantCardRowProps) {
  const t = useTranslations();
  const router = useRouter();
  const isMobile = useIsMobile();

  const isSimple = isSimpleProductVariant(isLastVariant, variant.attributeValues);

  // A variant with no attributes is the only one of a simple product: its name is not its SKU, which
  // already has its own column (and, on a phone, goes under the name)
  const variantLabel =
    variant.attributeValues.length > 0
      ? variant.attributeValues.map((av) => `${av.attribute.name}: ${av.value}`).join(' / ')
      : t(PRODUCT_CARD_ROW_MESSAGES.SIMPLE_PRODUCT);

  const variantDescription =
    [
      isMobile ? variant.sku : null,
      variant.barcode ? `${t(PRODUCT_CARD_ROW_MESSAGES.BARCODE_LABEL)}: ${variant.barcode}` : null,
    ]
      .filter(Boolean)
      .join(' · ') || undefined;

  const href = `/stores/${subdomain}/products/${productId}/variants/${variant.id}`;

  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isPendingDelete, startDeleteTransition] = useTransition();
  const [isOptimisticallyDeleting, setOptimisticDeleting] = useOptimistic(false);

  function handleDelete() {
    startDeleteTransition(async () => {
      setOptimisticDeleting(true);

      if (isSimple) {
        const result = await deleteProductBySubdomainAction(productId, subdomain);
        if (result.hasError) {
          toast.error(t(result.message ?? PRODUCT_ERROR_MESSAGES.DELETE_FAILED));
          return;
        }
        router.push(`/stores/${subdomain}/products`);
      } else {
        const result = await deleteVariantAction(variant.id, subdomain);
        if (result.hasError) {
          toast.error(t(result.message ?? PRODUCT_ERROR_MESSAGES.DELETE_FAILED));
          return;
        }
        setIsDeleteOpen(false);
        if (result.payload?.convertedToSimple) {
          toast.success(t(PRODUCT_SUCCESS_MESSAGES.CONVERTED_TO_SIMPLE));
        }
        router.refresh();
      }
    });
  }

  const deleteTitle = isSimple
    ? t(VARIANT_DETAIL_MESSAGES.DELETE_PRODUCT_TITLE)
    : isLastVariant
      ? t(VARIANT_DETAIL_MESSAGES.LAST_VARIANT_TITLE)
      : t(VARIANT_DETAIL_MESSAGES.DELETE_CONFIRM_TITLE);

  // Converting the last variant to simple deletes nothing, so no campaign notice
  const saleEventNotice = useDeleteSaleEventNotice({
    storeId,
    target: isSimple ? { productId } : isLastVariant ? null : { variantId: variant.id },
    open: isDeleteOpen,
  });

  const deleteDescription = withSaleEventNotice(
    isSimple
      ? t(VARIANT_DETAIL_MESSAGES.DELETE_PRODUCT_DESCRIPTION)
      : isLastVariant
        ? t(VARIANT_DETAIL_MESSAGES.LAST_VARIANT_DESCRIPTION)
        : t(VARIANT_DETAIL_MESSAGES.DELETE_CONFIRM_DESCRIPTION),
    saleEventNotice,
  );

  const deleteCancel = t(VARIANT_DETAIL_MESSAGES.DELETE_CANCEL);

  const deleteConfirm = isLastVariant && !isSimple
    ? t(VARIANT_DETAIL_MESSAGES.CONVERT_TO_SIMPLE_ACTION)
    : t(VARIANT_DETAIL_MESSAGES.DELETE_CONFIRM_ACTION);

  const deleteLabel = isSimple
    ? t(VARIANT_DETAIL_MESSAGES.DELETE_PRODUCT_BUTTON)
    : t(VARIANT_DETAIL_MESSAGES.DELETE_BUTTON);

  const [isEditOpen, setIsEditOpen] = useState(false);

  const priceEdit = (
    <VariantPriceInlineEdit
      variantId={variant.id}
      storeId={storeId}
      price={Number(variant.price)}
      canEdit={canEdit}
      explainLocked
    />
  );

  return (
    <>
      <IndustrialTableRow gridClassName={VARIANT_ROW_GRID_CLASSNAME}>
        {/* Column 1: Variant label. On a phone the SKU, the price and the stock (each with its label) go under the name */}
        <BaseCardHeader
          title={
            <Link href={href} className="hover:underline">
              {variantLabel}
            </Link>
          }
          description={
            isMobile ? (
              <span className="flex flex-col gap-1">
                {variantDescription && <span>{variantDescription}</span>}
                <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span className="flex items-center gap-2">
                    <Text as="span" size="caption">{t(PRODUCT_LIST_MESSAGES.COLUMN_PRICE)}</Text>
                    {priceEdit}
                  </span>
                  <span className="flex items-center gap-2">
                    <Text as="span" size="caption">{t(PRODUCT_LIST_MESSAGES.COLUMN_STOCK)}</Text>
                    <VariantStockAdjust variant={variant} storeId={storeId} subdomain={subdomain} productId={productId} canManageStock={canManageStock} canEdit={canEdit} explainLocked>
                      <VariantStockDisplay variant={variant} />
                    </VariantStockAdjust>
                  </span>
                </span>
              </span>
            ) : (
              variantDescription
            )
          }
          icon={
            <Avatar
              shape="square"
              src=""
              alt={variantLabel}
              fallback={<Package className="h-5 w-5 text-muted-foreground" />}
            >
              <Package />
            </Avatar>
          }
        />

        {/* Column 2: SKU (desktop only). Copying it is the "copy" action of the row */}
        {!isMobile && (
          <BaseCardContent className="flex items-center justify-center">
            <Text as="span" size="caption" mono>{variant.sku}</Text>
          </BaseCardContent>
        )}

        {/* Column 3: Price (desktop only) */}
        {!isMobile && (
          <BaseCardContent className="flex items-center justify-center">{priceEdit}</BaseCardContent>
        )}

        {/* Column 4: Stock (desktop only) */}
        {!isMobile && (
          <BaseCardContent className="flex items-center justify-center">
            <VariantStockAdjust variant={variant} storeId={storeId} subdomain={subdomain} productId={productId} canManageStock={canManageStock} canEdit={canEdit} explainLocked pencilAlign="end">
              <VariantStockDisplay variant={variant} />
            </VariantStockAdjust>
          </BaseCardContent>
        )}

        {/* Column 5: Actions */}
        <BaseCardFooter align="center" className="gap-1.5">
          <RowActions
            menuTitle={t(PRODUCT_CARD_ROW_MESSAGES.MORE_ACTIONS_ARIA)}
            menuDescription={variant.sku}
            actions={[
              {
                key: 'view',
                kind: 'view',
                label: t(PRODUCT_CARD_ROW_MESSAGES.VIEW_VARIANT),
                icon: <Eye />,
                href,
              },
              {
                key: 'edit',
                kind: 'edit',
                label: t(PRODUCT_CARD_ROW_MESSAGES.EDIT_ARIA),
                icon: <Pencil />,
                onSelect: () => setIsEditOpen(true),
              },
              {
                key: 'copy-sku',
                kind: 'copy',
                label: t(PRODUCT_CARD_ROW_MESSAGES.COPY_SKU_ARIA),
                icon: <Copy />,
                copyValue: variant.sku,
              },
              {
                key: 'delete',
                label: deleteLabel,
                icon: <Trash2 />,
                destructive: true,
                hidden: !canDelete,
                disabled: isOptimisticallyDeleting,
                onSelect: () => setIsDeleteOpen(true),
              },
            ]}
          />
        </BaseCardFooter>
      </IndustrialTableRow>

      <EditVariantDialog
        variantId={variant.id}
        storeId={storeId}
        productId={productId}
        open={isEditOpen}
        onOpenChange={setIsEditOpen}
        onSuccess={() => router.refresh()}
      />

      <ConfirmDialog
        open={isDeleteOpen}
        onOpenChange={setIsDeleteOpen}
        title={deleteTitle}
        description={deleteDescription}
        cancelLabel={deleteCancel}
        confirmLabel={deleteConfirm} confirmAction="delete"
        variant="destructive"
        isPending={isPendingDelete || isOptimisticallyDeleting}
        onConfirm={handleDelete}
      />
    </>
  );
}
