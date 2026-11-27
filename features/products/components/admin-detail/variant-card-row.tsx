'use client';

import { Eye, MoreHorizontal, Package, Pencil, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useOptimistic, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { Avatar } from '@/features/global/components/avatar/avatar';
import {
  BaseCard,
  BaseCardContent,
  BaseCardFooter,
  BaseCardHeader,
} from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { CopyButton } from '@/features/global/components/button/copy-button';
import { ConfirmDialog } from '@/features/global/components/dialog/confirm-dialog';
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
} from '@/features/products/constants';
import { useDeleteSaleEventNotice, withSaleEventNotice } from '@/features/products/hooks/use-delete-sale-event-notice';
import type { VariantCardRowProps } from '@/features/products/types/components';
import { isSimpleProductVariant } from '@/features/products/utils';
import {
  DropDrawer,
  DropDrawerContent,
  DropDrawerGroup,
  DropDrawerItem,
  DropDrawerSeparator,
  DropDrawerTrigger,
} from '@/features/shadcn/components/ui/dropdrawer';
import { Link } from '@/i18n/navigation';

/**
 * VariantCardRow
 *
 * Single variant displayed as a BaseCard row, mirroring the ProductCardRow pattern.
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

  return (
    <>
      <BaseCard
        grainy
        rounded="md"
        hover="primary"
        layout={isMobile ? 'column' : 'row'}
        size={isMobile ? 'md' : 'sm'}
        divided={!isMobile}
        padding="none"
        columnGap={isMobile ? 'sm' : 'none'}
        className={!isMobile ? 'grid! grid-cols-[2fr_1fr_1fr_1fr_120px]' : undefined}
      >
        {/* Column 1: Variant label */}
        <BaseCardHeader
          className="max-md:pb-0"
          title={
            <Link href={href} className="hover:underline">
              {variantLabel}
            </Link>
          }
          description={variantDescription}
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

        {/* Column 2: SKU (desktop only) */}
        {!isMobile && (
          <BaseCardContent className="flex grow items-center justify-center">
            {/* The copy button hangs off the right of the SKU instead of sharing its row: invisible, it still took space and pushed the SKU off the center */}
            <div className="group relative flex items-center">
              <Text as="span" size="caption" mono>{variant.sku}</Text>
              <CopyButton
                value={variant.sku}
                size="icon-xs"
                variant="outline"
                className="absolute left-full ml-1 opacity-0 transition-opacity group-hover:opacity-100"
              />
            </div>
          </BaseCardContent>
        )}

        {/* Column 3: Price (desktop only) */}
        {!isMobile && (
          <BaseCardContent className="flex grow items-center justify-center">
            <VariantPriceInlineEdit
              variantId={variant.id}
              storeId={storeId}
              price={Number(variant.price)}
              canEdit={canEdit}
              explainLocked
            />
          </BaseCardContent>
        )}

        {/* Column 4: Stock (desktop). On a phone it goes in the footer row, next to the actions */}
        {!isMobile && (
          <BaseCardContent className="flex grow items-center justify-center">
            <VariantStockAdjust variant={variant} storeId={storeId} subdomain={subdomain} productId={productId} canManageStock={canManageStock} canEdit={canEdit} explainLocked pencilAlign="end">
              <VariantStockDisplay variant={variant} />
            </VariantStockAdjust>
          </BaseCardContent>
        )}

        {/* Column 5: Actions */}
        <BaseCardFooter
          align={isMobile ? 'end' : 'center'}
          className={isMobile ? 'w-full gap-2 border-t border-border pt-2' : 'w-auto flex-none gap-2'}
        >
          {/* Phone: the name and the SKU are above, a line, and here in one row the price and the stock (each with its label) and the actions */}
          {isMobile && (
            <div className="mr-auto flex flex-wrap items-center gap-x-4 gap-y-1">
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">{t(PRODUCT_LIST_MESSAGES.COLUMN_PRICE)}</span>
                <VariantPriceInlineEdit variantId={variant.id} storeId={storeId} price={Number(variant.price)} canEdit={canEdit} explainLocked />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">{t(PRODUCT_LIST_MESSAGES.COLUMN_STOCK)}</span>
                <VariantStockAdjust variant={variant} storeId={storeId} subdomain={subdomain} productId={productId} canManageStock={canManageStock} canEdit={canEdit} explainLocked>
                  <VariantStockDisplay variant={variant} />
                </VariantStockAdjust>
              </div>
            </div>
          )}
          {/* DropDrawer — hidden on xl, shown on smaller screens */}
          <DropDrawer>
            <DropDrawerTrigger asChild>
              <Button
                size="icon-xs"
                variant="outline"
                aria-label={t(PRODUCT_CARD_ROW_MESSAGES.MORE_ACTIONS_ARIA)}
                className="xl:hidden"
              >
                <MoreHorizontal className="h-3.5 w-3.5" />
              </Button>
            </DropDrawerTrigger>
            <DropDrawerContent title={variant.sku} description={t('products.cardRow.variantMenuDescription')}>
              <DropDrawerGroup>
                <DropDrawerItem asChild>
                  <Link href={href} className="flex items-center gap-2">
                    <Eye className="h-3.5 w-3.5" />
                    {t(PRODUCT_CARD_ROW_MESSAGES.VIEW_VARIANT)}
                  </Link>
                </DropDrawerItem>
                <EditVariantDialog
                  variantId={variant.id}
                  storeId={storeId}
                  productId={productId}
                  onSuccess={() => router.refresh()}
                  trigger={
                    <DropDrawerItem>
                      <Pencil className="h-3.5 w-3.5" />
                      {t(PRODUCT_CARD_ROW_MESSAGES.EDIT_ARIA)}
                    </DropDrawerItem>
                  }
                />
              </DropDrawerGroup>
              {canDelete && (
                <>
                  <DropDrawerSeparator />
                  <DropDrawerGroup>
                    <DropDrawerItem variant="destructive" onSelect={() => setIsDeleteOpen(true)}>
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                      {deleteLabel}
                    </DropDrawerItem>
                  </DropDrawerGroup>
                </>
              )}
            </DropDrawerContent>
          </DropDrawer>

          {/* Individual icon buttons — desktop xl only */}
          <Button
            asChild
            size="icon-xs"
            variant="outline"
            aria-label={t(PRODUCT_CARD_ROW_MESSAGES.VIEW_VARIANT)}
            className="hidden xl:flex"
          >
            <Link href={href}>
              <Eye className="h-3.5 w-3.5" />
            </Link>
          </Button>
          <EditVariantDialog
            variantId={variant.id}
            storeId={storeId}
            productId={productId}
            onSuccess={() => router.refresh()}
            trigger={
              <Button
                size="icon-xs"
                variant="outline"
                aria-label={t(PRODUCT_CARD_ROW_MESSAGES.EDIT_ARIA)}
                className="hidden xl:flex"
              >
                <Pencil className="h-3.5 w-3.5" />
              </Button>
            }
          />
          {canDelete && (
            <Button
              size="icon-xs"
              variant="outline"
              aria-label={deleteLabel}
              onClick={() => setIsDeleteOpen(true)}
              disabled={isOptimisticallyDeleting}
              className="hidden xl:flex"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
        </BaseCardFooter>
      </BaseCard>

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
