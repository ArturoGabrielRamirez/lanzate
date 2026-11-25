'use client';

import { Duplicate } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowRightLeft, Edit2, Eye, MoreHorizontal, Package, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useOptimistic, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { Avatar } from '@/features/global/components/avatar/avatar';
import { Badge } from '@/features/global/components/badge/badge';
import {
  BaseCardContent,
  BaseCardExpandable,
  BaseCardFooter,
  BaseCardHeader,
} from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { CopyButton } from '@/features/global/components/button/copy-button';
import { ExpandToggleButton } from '@/features/global/components/button/expand-toggle-button';
import { ViewDetailsButton } from '@/features/global/components/button/view-details-button';
import { ConfirmDialog } from '@/features/global/components/dialog/confirm-dialog';
import { IndustrialTableRow } from '@/features/global/components/industrial-table';
import { Item } from '@/features/global/components/item/item';
import { WithShortcut } from '@/features/global/components/keyboard-shortcuts/shortcut-hint';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/features/global/components/tooltip/tooltip';
import { Typography } from '@/features/global/components/typography/typography/typography';
import type { CropCoords } from '@/features/global/types/media.types';
import { formatCurrency } from '@/features/global/utils/format-currency';
import { deleteProductAction } from '@/features/products/actions/delete-product.action';
import { duplicateProductAction } from '@/features/products/actions/duplicate-product.action';
import { LockedEditPencil } from '@/features/products/components/admin-detail/locked-edit-pencil';
import { StockPencilLayout } from '@/features/products/components/admin-detail/stock-pencil-layout';
import { VariantPriceInlineEdit } from '@/features/products/components/admin-detail/variant-price-inline-edit';
import { VariantStockAdjust } from '@/features/products/components/admin-detail/variant-stock-adjust';
import { EditProductForm } from '@/features/products/components/edit-form/edit-product-form';
import { TransferStockDialog } from '@/features/products/components/inventory/transfer-stock-dialog';
import { INVENTORY_STATUS_MESSAGES, PRODUCT_CARD_ROW_MESSAGES, PRODUCT_ERROR_MESSAGES, PRODUCT_FORM_STEPS, PRODUCT_ROW_GRID_CLASSNAME, PRODUCT_STATUS_MESSAGES, PRODUCT_SUCCESS_MESSAGES } from '@/features/products/constants';
import { useDeleteSaleEventNotice, withSaleEventNotice } from '@/features/products/hooks/use-delete-sale-event-notice';
import type { ProductCardRowProps } from '@/features/products/types';
import { isStockTracked } from '@/features/products/utils/is-stock-tracked';
import { toStockAdjustVariant } from '@/features/products/utils/to-stock-adjust-variant';
import {
  DropDrawer,
  DropDrawerContent,
  DropDrawerGroup,
  DropDrawerItem,
  DropDrawerLabel,
  DropDrawerSeparator,
  DropDrawerTrigger,
} from '@/features/shadcn/components/ui/dropdrawer';
import { Link, useRouter } from '@/i18n/navigation';

import type { ProductImage } from '@prisma/client';


/**
 * Derives CropCoords from a ProductImage's five nullable float columns.
 * Returns undefined when any column is null (legacy image → no transform).
 */
function resolveCropCoords(image: ProductImage): CropCoords | undefined {
  const { cropX, cropY, cropWidth, cropHeight, cropScale } = image;
  if (
    cropX == null ||
    cropY == null ||
    cropWidth == null ||
    cropHeight == null ||
    cropScale == null
  ) {
    return undefined;
  }
  return { x: cropX, y: cropY, width: cropWidth, height: cropHeight, scale: cropScale };
}

export function ProductCardRow({
  product,
  storeId,
  subdomain,
  canEdit = true,
  canDelete = true,
  canDuplicate = true,
  canManageStock = true,
}: ProductCardRowProps) {
  const t = useTranslations();
  const router = useRouter();
  const [expanded, setExpanded] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isPendingDelete, startDeleteTransition] = useTransition();
  const [isOptimisticallyDeleting, setOptimisticDeleting] = useOptimistic(false);
  const saleEventNotice = useDeleteSaleEventNotice({ storeId, target: { productId: product.id }, open: isDeleteOpen });
  const [isDuplicateOpen, setIsDuplicateOpen] = useState(false);
  const [isPendingDuplicate, startDuplicateTransition] = useTransition();
  const [isOptimisticallyDuplicating, setOptimisticDuplicating] = useOptimistic(false);

  const statusVariants = {
    ACTIVE: 'default',
    DRAFT: 'outline',
    ARCHIVED: 'outline',
  } as const;

  const startingPrice = product.variants.length > 0
    ? Math.min(...product.variants.map(v => Number(v.price)))
    : 0;

  // Only the variants that count their stock add to the total; none of them = unlimited
  const isVariantTracked = (variant: { trackInventory: boolean }) =>
    isStockTracked({ productTrackInventory: product.trackInventory, variantTrackInventory: variant.trackInventory });
  const trackedVariants = product.variants.filter(isVariantTracked);
  const totalStock = trackedVariants.reduce((sum, v) => sum + v.totalStock, 0);
  const isUnlimitedStock = trackedVariants.length === 0;
  // Some variants count their stock and others do not: the total only adds up the first ones, so say how many are left out
  const alsoUnlimitedCount = isUnlimitedStock ? 0 : product.variants.length - trackedVariants.length;
  const alsoUnlimited = alsoUnlimitedCount > 0 ? t(INVENTORY_STATUS_MESSAGES.ALSO_UNLIMITED, { count: alsoUnlimitedCount }) : null;

  const getInventoryStatus = (stock: number): 'OUT_OF_STOCK' | 'LOW_STOCK' | 'IN_STOCK' => {
    if (stock === 0) return 'OUT_OF_STOCK';
    if (stock < 10) return 'LOW_STOCK';
    return 'IN_STOCK';
  };

  const inventoryStatus = isUnlimitedStock ? null : getInventoryStatus(totalStock);

  const inventoryBadgeVariants = {
    IN_STOCK: 'default',
    LOW_STOCK: 'secondary',
    OUT_OF_STOCK: 'destructive',
  } as const;

  const firstVariantSku = product.variants[0]?.sku ?? null;

  const isSimpleProduct =
    product.variants.length === 1 &&
    (!product.variants[0].attributeValues || product.variants[0].attributeValues.length === 0);

  // The price and the stock of the row are those of its only variant when the product is simple; with
  // variants they are a "from" price and a sum, so they are edited in each variant's own line
  const simpleVariant = isSimpleProduct ? product.variants[0] : null;

  const handleView = () => {
    router.push(`/stores/${subdomain}/products/${product.id}`);
  };

  const handleDuplicate = () => {
    startDuplicateTransition(async () => {
      setOptimisticDuplicating(true);
      setIsDuplicateOpen(false);
      const toastId = toast.loading(t(PRODUCT_CARD_ROW_MESSAGES.DUPLICATE_LOADING));
      const result = await duplicateProductAction(product.id, storeId);
      toast.dismiss(toastId);
      if (result.hasError) {
        toast.error(t(result.message ?? PRODUCT_ERROR_MESSAGES.DUPLICATE_FAILED));
        return;
      }
      toast.success(t(PRODUCT_SUCCESS_MESSAGES.DUPLICATE));
      router.refresh();
    });
  };

  const handleDelete = () => {
    startDeleteTransition(async () => {
      setOptimisticDeleting(true);
      const result = await deleteProductAction(product.id, storeId);
      if (result.hasError) {
        toast.error(t(result.message ?? PRODUCT_ERROR_MESSAGES.DELETE_FAILED));
        return;
      }
      setIsDeleteOpen(false);
      toast.success(t(PRODUCT_SUCCESS_MESSAGES.DELETE));
      router.refresh();
    });
  };

  // A product with variants shows a "from" price and a sum of stock: they are not edited here but in each
  // variant, so the grey pencil says so and leads to the variants step of the form (to whoever can edit)
  const variantsPencil = (kind: 'price' | 'stock') => (
    <LockedEditPencil
      title={t(kind === 'price' ? 'products.lockedEdit.variantsPriceTitle' : 'products.lockedEdit.variantsStockTitle')}
      description={t(kind === 'price' ? 'products.lockedEdit.variantsPriceDescription' : 'products.lockedEdit.variantsStockDescription')}
      action={
        canEdit
          ? {
              label: t('products.lockedEdit.goToVariants'),
              productId: product.id,
              storeId,
              subdomain,
              canManageStock,
              section: PRODUCT_FORM_STEPS.OPTIONS_VARIANTS,
            }
          : undefined
      }
    />
  );

  const stockCount =
    inventoryStatus === null ? (
      <span className="text-sm text-muted-foreground">{t(INVENTORY_STATUS_MESSAGES.UNLIMITED)}</span>
    ) : inventoryStatus === 'OUT_OF_STOCK' ? (
      <Badge variant="danger" size="sm">
        {t(INVENTORY_STATUS_MESSAGES.OUT_OF_STOCK)}
      </Badge>
    ) : (
      <div className="flex items-center gap-2">
        <span className="text-sm text-foreground">{totalStock} uds.</span>
        {inventoryStatus === 'LOW_STOCK' && (
          <Badge variant={inventoryBadgeVariants.LOW_STOCK} size="sm">
            {t(INVENTORY_STATUS_MESSAGES.LOW_STOCK)}
          </Badge>
        )}
      </div>
    );
  const stockSummary = alsoUnlimited ? (
    <div className="flex flex-col items-center gap-0.5">
      {stockCount}
      <span className="text-xs text-muted-foreground">{alsoUnlimited}</span>
    </div>
  ) : (
    stockCount
  );

  return (
    <>

      <IndustrialTableRow
        gridClassName={PRODUCT_ROW_GRID_CLASSNAME}
        expandable
        expanded={expanded}
        onExpandedChange={setExpanded}
      >
        {/* Col 1: Product image + name + brand + price */}
        <BaseCardHeader
          title={(
            <Link
              href={`/stores/${subdomain}/products/${product.id}`}
              data-row-interactive="true"
              className="hover:underline underline-offset-2"
              onClick={(e) => e.stopPropagation()}
            >
              {product.name}
            </Link>
          )}
          description={
            <span className="text-xs text-muted-foreground line-clamp-1">
              {product.brand || t('products.cardRow.noBrand')}
            </span>
          }
          action={
            simpleVariant ? (
              <span className="shrink-0 whitespace-nowrap">
                <VariantPriceInlineEdit variantId={simpleVariant.id} storeId={storeId} price={Number(simpleVariant.price)} canEdit={canEdit} explainLocked />
              </span>
            ) : (
              <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap">
                <span className="text-sm font-semibold">{startingPrice > 0 ? formatCurrency(startingPrice) : '—'}</span>
                {variantsPencil('price')}
              </span>
            )
          }
          icon={(
            (() => {
              const primaryImg = product.images?.find(img => img.isPrimary) ?? product.images?.[0];
              return (
                <Avatar
                  shape='square'
                  src={primaryImg?.url ?? ''}
                  alt={product.name}
                  fallback={<Package className="h-5 w-5 text-muted-foreground" />}
                  cropCoords={primaryImg ? resolveCropCoords(primaryImg) : undefined}
                />
              );
            })()
          )}
        />

        {/* Desktop: Col 2 — Status */}
        <BaseCardContent className="hidden items-center justify-center md:flex">
          <Badge variant={statusVariants[product.status]} size="sm">
            {t(PRODUCT_STATUS_MESSAGES[product.status])}
          </Badge>
        </BaseCardContent>

        {/* Desktop: Col 3 — Stock */}
        <BaseCardContent className="hidden items-center justify-center md:flex">
          {simpleVariant ? (
            <VariantStockAdjust variant={toStockAdjustVariant(product, simpleVariant)} storeId={storeId} subdomain={subdomain} productId={product.id} canManageStock={canManageStock} canEdit={canEdit} explainLocked pencilAlign="end">
              {stockSummary}
            </VariantStockAdjust>
          ) : (
            <StockPencilLayout align="end" pencil={variantsPencil('stock')}>
              {stockSummary}
            </StockPencilLayout>
          )}
        </BaseCardContent>

        {/* Desktop xl: Col 4 — SKU */}
        {/* Same height as the status and stock cells (h-11), so the column separators are inset the same.
            The SKU sits on the left and the copy button on the right edge, so both line up in every row
            whatever the length of the SKU (centering the pair made the button shift from row to row) */}
        <BaseCardContent className="items-center gap-2 hidden xl:flex h-11 py-0">
          <Item
            className="w-full"
            variant="ghost"
            padding="none"
            label={firstVariantSku ?? "—"}
            description={firstVariantSku ? t('products.cardRow.moreVariants', { count: product.variants.length - 1 }) : undefined}
            suffix={firstVariantSku ? (
              <CopyButton
                value={firstVariantSku}
                size="icon-sm"
                variant="default"
                data-row-interactive="true"
                onMouseDown={(event) => event.stopPropagation()}
                aria-label={t('products.cardRow.copySkuAria')}
              />
            ) : undefined}
          />
        </BaseCardContent>

        {/* Actions footer */}
        <BaseCardFooter align="center" className="gap-1.5">
          {/* Mobile/mid: DropDrawer (hasta xl) */}
          <DropDrawer>
            <DropDrawerTrigger asChild>
              <Button
                data-row-interactive="true"
                size="icon-sm"
                variant="outline"
                aria-label={t('products.cardRow.moreActionsAria')}
                onClick={(event) => event.stopPropagation()}
                className="xl:hidden"
              >
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropDrawerTrigger>
            <DropDrawerContent>
              <DropDrawerLabel className="flex flex-col">
                <Typography as="span" variant="small" weight="semibold" className="font-mono text-lg">{product.name}</Typography>
                <Typography as="span" variant="muted" className="font-mono text-xs">{product.brand || t('products.cardRow.noBrand')}</Typography>
              </DropDrawerLabel>
              <DropDrawerSeparator />
              <DropDrawerGroup>
                <DropDrawerItem onClick={handleView}>
                  <Eye className="h-4 w-4 mr-2" />
                  {t('products.cardRow.viewDetails')}
                </DropDrawerItem>
                {canEdit && (
                  <EditProductForm
                    productId={product.id}
                    storeId={storeId}
                    subdomain={subdomain}
                    canManageStock={canManageStock}
                    trigger={(
                      <DropDrawerItem>
                        <Edit2 className="h-4 w-4 mr-2" />
                        {t('products.cardRow.edit')}
                      </DropDrawerItem>
                    )}
                  />
                )}
                {canDuplicate && (
                  <DropDrawerItem onClick={() => setIsDuplicateOpen(true)}>
                    <HugeiconsIcon icon={Duplicate} className="h-4 w-4 mr-2" />
                    {t('products.cardRow.duplicate')}
                  </DropDrawerItem>
                )}
              </DropDrawerGroup>
              <DropDrawerSeparator />
              {canManageStock && (
                <DropDrawerGroup>
                  <DropDrawerItem onSelect={() => setTransferOpen(true)}>
                    <ArrowRightLeft className="h-4 w-4 mr-2" />
                    {t('products.cardRow.transferStock')}
                  </DropDrawerItem>
                </DropDrawerGroup>
              )}
              {canDelete && (
                <>
                  <DropDrawerSeparator />
                  <DropDrawerGroup>
                    <DropDrawerItem variant="destructive" onSelect={() => setIsDeleteOpen(true)}>
                      <Trash2 className="h-4 w-4 mr-2" />
                      {t('products.cardRow.delete')}
                    </DropDrawerItem>
                  </DropDrawerGroup>
                </>
              )}
            </DropDrawerContent>
          </DropDrawer>

          {/* Desktop xl: botones individuales */}
          <div className="hidden xl:flex items-center gap-1.5">
            {canEdit && (
              <EditProductForm
                productId={product.id}
                storeId={storeId}
                subdomain={subdomain}
                canManageStock={canManageStock}
                trigger={(
                  <Button
                    size="icon-sm"
                    variant="outline"
                    data-row-interactive="true"
                    data-keyboard-edit="true"
                    shortcutKey="E"
                    tooltip={t('products.cardRow.edit')}
                    aria-label={t('products.cardRow.editAria')}
                    onClick={(event) => event.stopPropagation()}
                  >
                    <Edit2 />
                  </Button>
                )}
              />
            )}
            {canDuplicate && (
              <Button
                size="icon-sm"
                variant="outline"
                data-row-interactive="true"
                tooltip={t('products.cardRow.duplicate')}
                onClick={(event) => { event.stopPropagation(); setIsDuplicateOpen(true); }}
                aria-label={t('products.cardRow.duplicate')}
                isLoading={isPendingDuplicate || isOptimisticallyDuplicating}
                disabled={isPendingDuplicate || isOptimisticallyDuplicating}
              >
                <HugeiconsIcon icon={Duplicate} />
              </Button>
            )}
            {canManageStock && (
              <Button
                size="icon-sm"
                variant="outline"
                data-row-interactive="true"
                tooltip={t('products.cardRow.transferStock')}
                onClick={(event) => { event.stopPropagation(); setTransferOpen(true); }}
                aria-label={t('products.cardRow.transferStock')}
              >
                <ArrowRightLeft />
              </Button>
            )}
            {canDelete && (
              <WithShortcut letter="⌫">
                <Button
                  size="icon-sm"
                  variant="outline"
                  data-row-interactive="true"
                  data-keyboard-delete="true"
                  tooltip={t('products.cardRow.delete')}
                  onClick={(event) => { event.stopPropagation(); setIsDeleteOpen(true); }}
                  aria-label={t('products.cardRow.delete')}
                >
                  <Trash2 />
                </Button>
              </WithShortcut>
            )}
          </div>

          {/* Siempre visible: View Detail */}
          <ViewDetailsButton
            href={`/stores/${subdomain}/products/${product.id}`}
            label={t('products.cardRow.viewDetails')}
            data-row-interactive="true"
            onClick={(event) => event.stopPropagation()}
          />

          {/* Siempre visible: Expand (útil en desktop también para ver variantes) */}
          <ExpandToggleButton
            variant="outline"
            isExpanded={expanded}
            onToggle={(event) => { event.stopPropagation(); setExpanded(v => !v); }}
            aria-label={expanded ? t('products.cardRow.collapseAria') : t('products.cardRow.expandAria')}
            data-row-interactive="true"
          />
        </BaseCardFooter>

        <BaseCardExpandable>
          <div className="bg-muted/30 px-4 py-4">
            {/* Status + Stock — solo visible en mobile (columnas ocultas en md+) */}
            <div className="flex flex-wrap items-center gap-2 mb-3 md:hidden">
              <Badge variant={statusVariants[product.status]} size="sm">
                {t(PRODUCT_STATUS_MESSAGES[product.status])}
              </Badge>
              {inventoryStatus === null ? (
                <span className="text-xs text-muted-foreground">{t(INVENTORY_STATUS_MESSAGES.UNLIMITED)}</span>
              ) : inventoryStatus === 'OUT_OF_STOCK' ? (
                <Badge variant="danger" size="sm">
                  {t(INVENTORY_STATUS_MESSAGES.OUT_OF_STOCK)}
                </Badge>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-foreground">{totalStock} uds.</span>
                  {alsoUnlimited && <span className="text-xs text-muted-foreground">{alsoUnlimited}</span>}
                  {inventoryStatus === 'LOW_STOCK' && (
                    <Badge variant={inventoryBadgeVariants.LOW_STOCK} size="sm">
                      {t(INVENTORY_STATUS_MESSAGES.LOW_STOCK)}
                    </Badge>
                  )}
                </div>
              )}
            </div>

            {isSimpleProduct ? (
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-2">
                  <Typography as="span" variant="eyebrow-sm" weight="semibold" className="rounded-full bg-muted px-2 py-0.5 tracking-wider">
                    {t('products.cardRow.simpleProduct')}
                  </Typography>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-none border border-border/50 bg-background/50 p-2">
                    <Typography as="div" variant="eyebrow-sm" weight="semibold" className="tracking-wider">
                      SKU
                    </Typography>
                    <div className="mt-1 font-mono text-xs text-foreground">
                      {firstVariantSku ?? '—'}
                    </div>
                  </div>
                  <div className="rounded-none border border-border/50 bg-background/50 p-2">
                    <Typography as="div" variant="eyebrow-sm" weight="semibold" className="tracking-wider">
                      Stock
                    </Typography>
                    <div className="mt-1 text-xs text-foreground">
                      {simpleVariant ? (
                        <VariantStockAdjust variant={toStockAdjustVariant(product, simpleVariant)} storeId={storeId} subdomain={subdomain} productId={product.id} canManageStock={canManageStock} canEdit={canEdit} explainLocked>
                          <span>{isUnlimitedStock ? t(INVENTORY_STATUS_MESSAGES.UNLIMITED) : `${totalStock} uds.`}</span>
                        </VariantStockAdjust>
                      ) : (
                        <span className="inline-flex items-center gap-1">
                          {isUnlimitedStock ? t(INVENTORY_STATUS_MESSAGES.UNLIMITED) : `${totalStock} uds.`}
                          {alsoUnlimited && <span className="text-muted-foreground">{alsoUnlimited}</span>}
                          {variantsPencil('stock')}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                {product.variants[0] && (
                  <Link
                    href={`/stores/${subdomain}/products/${product.id}/variants/${product.variants[0].id}`}
                    className="self-start text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
                    data-row-interactive="true"
                  >
                    {t('products.cardRow.viewVariant')} →
                  </Link>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <Typography as="h4" variant="eyebrow" weight="semibold" className="text-xs tracking-wider">
                  {t('products.cardRow.variantsTitle')} · {product.variants.length}
                </Typography>

                {product.variants.length > 0 ? (
                  <div className="grid gap-2">
                    {product.variants.map((variant) => (
                      <div
                        key={variant.id}
                        className="flex flex-col gap-3 rounded-none border border-border/50 bg-background/50 p-3 text-sm md:flex-row md:items-center md:justify-between md:gap-4 md:p-2"
                      >
                        {/* On a phone each variant is a small panel: SKU and attributes on top, then stock and price
                            in two labelled columns and the transfer button; from md up it is one line again */}
                        <div className="flex min-w-0 flex-col gap-1.5 md:flex-1 md:flex-row md:flex-wrap md:items-center md:gap-2">
                          <Link
                            href={`/stores/${subdomain}/products/${product.id}/variants/${variant.id}`}
                            className="truncate font-mono text-sm font-semibold text-foreground underline-offset-2 hover:underline md:text-xs md:font-normal md:text-muted-foreground md:hover:text-foreground"
                            data-row-interactive="true"
                          >
                            {variant.sku}
                          </Link>

                          {variant.attributeValues && variant.attributeValues.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {variant.attributeValues.map((av, idx) => (
                                <Badge key={idx} variant="outline" size="sm" className="bg-background">
                                  <span className="text-muted-foreground mr-1">{av.attribute.name}:</span>
                                  {av.value}
                                </Badge>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="grid grid-cols-2 gap-x-4 gap-y-2 md:flex md:shrink-0 md:items-center md:gap-3">
                          <div className="flex min-w-0 flex-col md:block">
                          <span className="text-xs text-muted-foreground md:hidden">{t('products.cardRow.stockLabel')}</span>
                          <VariantStockAdjust variant={toStockAdjustVariant(product, variant)} storeId={storeId} subdomain={subdomain} productId={product.id} canManageStock={canManageStock} canEdit={canEdit} explainLocked>
                          {!isVariantTracked(variant) ? (
                            <span className="text-xs text-muted-foreground">{t('products.cardRow.unlimitedStock')}</span>
                          ) : variant.totalStock === 0 ? (
                            <Badge variant="danger" size="sm">{t('products.cardRow.outOfStock')}</Badge>
                          ) : (
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <span className="cursor-default text-xs text-muted-foreground underline decoration-dotted">
                                    {variant.totalStock} uds.
                                  </span>
                                </TooltipTrigger>
                                <TooltipContent side="left">
                                  <div className="flex flex-col gap-1">
                                    {variant.inventory.map((inv) => (
                                      <div key={inv.branchName} className="flex justify-between gap-4">
                                        <span className="text-primary-foreground/80">{inv.branchName}</span>
                                        <span className="font-medium">{inv.quantity} uds.</span>
                                      </div>
                                    ))}
                                  </div>
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          )}
                          </VariantStockAdjust>
                          </div>
                          <div className="flex min-w-0 flex-col md:block">
                            <span className="text-xs text-muted-foreground md:hidden">{t('products.cardRow.priceLabel')}</span>
                            <VariantPriceInlineEdit variantId={variant.id} storeId={storeId} price={Number(variant.price)} canEdit={canEdit} explainLocked />
                          </div>
                          {canManageStock && (
                            <TransferStockDialog
                              context={{ type: "variant", variantId: variant.id, variantLabel: variant.sku }}
                              storeId={storeId}
                              trigger={
                                <Button
                                  size="sm"
                                  variant="outline"
                                  startIcon={<ArrowRightLeft className="size-4" />}
                                  data-row-interactive="true"
                                  aria-label={t('products.cardRow.transferStockAria', { name: variant.sku })}
                                  className="col-span-2 md:hidden"
                                >
                                  {t('products.cardRow.transferStock')}
                                </Button>
                              }
                            />
                          )}
                          {canManageStock && (
                            <TransferStockDialog
                              context={{ type: "variant", variantId: variant.id, variantLabel: variant.sku }}
                              storeId={storeId}
                              trigger={
                                <Button
                                  size="icon-sm"
                                  variant="ghost"
                                  data-row-interactive="true"
                                  aria-label={t('products.cardRow.transferStockAria', { name: variant.sku })}
                                  className="hidden md:inline-flex"
                                >
                                  <ArrowRightLeft className="h-3.5 w-3.5" />
                                </Button>
                              }
                            />
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex h-16 items-center justify-center rounded-none border border-dashed border-border bg-background/20 text-sm text-muted-foreground">
                    {t('products.cardRow.noVariants')}
                  </div>
                )}
              </div>
            )}
          </div>
        </BaseCardExpandable>
      </IndustrialTableRow>

      {canManageStock && product.variants.length > 0 && (
        <TransferStockDialog
          context={{ type: "product", product }}
          storeId={storeId}
          open={transferOpen}
          onOpenChange={setTransferOpen}
        />
      )}

      <ConfirmDialog
        open={isDeleteOpen}
        onOpenChange={setIsDeleteOpen}
        title={t(PRODUCT_CARD_ROW_MESSAGES.DELETE_CONFIRM_TITLE)}
        description={withSaleEventNotice(t(PRODUCT_CARD_ROW_MESSAGES.DELETE_CONFIRM_DESCRIPTION), saleEventNotice)}
        cancelLabel={t(PRODUCT_CARD_ROW_MESSAGES.DELETE_CONFIRM_CANCEL)}
        confirmLabel={t(PRODUCT_CARD_ROW_MESSAGES.DELETE_CONFIRM_ACTION)} confirmAction="delete"
        variant="destructive"
        isPending={isPendingDelete || isOptimisticallyDeleting}
        onConfirm={handleDelete}
      />

      <ConfirmDialog
        open={isDuplicateOpen}
        onOpenChange={setIsDuplicateOpen}
        title={t(PRODUCT_CARD_ROW_MESSAGES.DUPLICATE_CONFIRM_TITLE)}
        description={t(PRODUCT_CARD_ROW_MESSAGES.DUPLICATE_CONFIRM_DESCRIPTION)}
        cancelLabel={t(PRODUCT_CARD_ROW_MESSAGES.DUPLICATE_CONFIRM_CANCEL)}
        confirmLabel={t(PRODUCT_CARD_ROW_MESSAGES.DUPLICATE_CONFIRM_ACTION)}
        isPending={isPendingDuplicate || isOptimisticallyDuplicating}
        onConfirm={handleDuplicate}
      />
    </>
  );
}
