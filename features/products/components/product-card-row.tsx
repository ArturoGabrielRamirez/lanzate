'use client';

import { Duplicate } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowRightLeft, ArrowUpRight, ChevronDown, Edit2, MoreHorizontal, Package, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useOptimistic, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { Avatar } from '@/features/global/components/avatar/avatar';
import { Badge } from '@/features/global/components/badge/badge';
import {
  BaseCard,
  BaseCardContent,
  BaseCardExpandable,
  BaseCardFooter,
  BaseCardHeader,
} from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { CancelButton } from '@/features/global/components/button/cancel-button';
import { CopyButton } from '@/features/global/components/button/copy-button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog';
import { Item } from '@/features/global/components/item/item';
import { WithShortcut } from '@/features/global/components/keyboard-shortcuts/shortcut-hint';
import { Typography } from '@/features/global/components/typography/typography/typography';
import type { CropCoords } from '@/features/global/types/media.types';
import { formatCurrency } from '@/features/global/utils/format-currency';
import { deleteProductAction } from '@/features/products/actions/delete-product.action';
import { duplicateProductAction } from '@/features/products/actions/duplicate-product.action';
import { EditProductForm } from '@/features/products/components/edit-form/edit-product-form';
import { TransferStockDialog } from '@/features/products/components/inventory/transfer-stock-dialog';
import {
  INVENTORY_STATUS_MESSAGES,
  PRODUCT_CARD_ROW_MESSAGES,
  PRODUCT_ERROR_MESSAGES,
  PRODUCT_STATUS_MESSAGES,
  PRODUCT_SUCCESS_MESSAGES,
} from '@/features/products/constants';
import type { ProductCardRowProps } from '@/features/products/types';
import {
  DropDrawer,
  DropDrawerContent,
  DropDrawerGroup,
  DropDrawerItem,
  DropDrawerLabel,
  DropDrawerSeparator,
  DropDrawerTrigger,
} from '@/features/shadcn/components/ui/dropdrawer';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/features/shadcn/components/ui/tooltip';
import { cn } from '@/features/shadcn/utils/cn';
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

  const totalStock = product.variants.reduce((sum, v) => sum + v.totalStock, 0);
  const hasInventoryRows = product.variants.some(v => v.inventory.length > 0);
  // No inventory rows + totalStock 0 means initialStock was null (unlimited)
  const isUnlimitedStock = !product.trackInventory || (totalStock === 0 && !hasInventoryRows);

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

  return (
    <>
      {false && (
      <BaseCard
        grainy
        rounded="md"
        hover="primary"
        expandable
        layout="row"
        size="sm"
        divided
        padding="none"
        columnGap="none"
        expanded={expanded}
        onExpandedChange={setExpanded}
        className={cn(
          '*:data-[slot=base-card-content]:border-l-0',
          'md:grid! md:grid-cols-[2fr_1fr_1fr_120px]',
          'xl:grid-cols-[2fr_1fr_1fr_1.5fr_240px]',
          'md:*:data-[slot=base-card-content]:border-l',
        )}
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
            <span className="shrink-0 text-sm font-semibold whitespace-nowrap">
              {startingPrice > 0 ? formatCurrency(startingPrice) : '—'}
            </span>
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
          {inventoryStatus === null ? (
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
          )}
        </BaseCardContent>

        {/* Desktop xl: Col 4 — SKU */}
        <BaseCardContent className="items-center gap-2 justify-center hidden xl:flex">
          <Item
            variant="ghost"
            padding="sm"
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
                  <ArrowUpRight className="h-4 w-4 mr-2" />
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
          <Button
            asChild
            size="icon-sm"
            variant="outline"
            data-row-interactive="true"
            tooltip={t('products.cardRow.viewDetails')}
            aria-label={t('products.cardRow.viewDetails')}
          >
            <Link
              href={`/stores/${subdomain}/products/${product.id}`}
              onClick={(event) => event.stopPropagation()}
            >
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </Button>

          {/* Siempre visible: Expand (útil en desktop también para ver variantes) */}
          <Button
            variant="outline"
            size="icon-sm"
            data-row-interactive="true"
            onClick={(event) => { event.stopPropagation(); setExpanded(v => !v); }}
            aria-label={expanded ? t('products.cardRow.collapseAria') : t('products.cardRow.expandAria')}
          >
            <ChevronDown className={cn("h-4 w-4 transition-transform duration-200", expanded && "rotate-180")} />
          </Button>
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
                  <div className="rounded-md border border-border/50 bg-background/50 p-2">
                    <Typography as="div" variant="eyebrow-sm" weight="semibold" className="tracking-wider">
                      SKU
                    </Typography>
                    <div className="mt-1 font-mono text-xs text-foreground">
                      {firstVariantSku ?? '—'}
                    </div>
                  </div>
                  <div className="rounded-md border border-border/50 bg-background/50 p-2">
                    <Typography as="div" variant="eyebrow-sm" weight="semibold" className="tracking-wider">
                      Stock
                    </Typography>
                    <div className="mt-1 text-xs text-foreground">
                      {totalStock} uds.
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
                        className="flex items-center justify-between rounded-md border border-border/50 bg-background/50 p-2 text-sm"
                      >
                        <div className="flex flex-1 flex-wrap items-center gap-2">
                          <Link
                            href={`/stores/${subdomain}/products/${product.id}/variants/${variant.id}`}
                            className="font-mono text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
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

                        <div className="flex shrink-0 items-center gap-3">
                          {variant.totalStock === 0 && variant.inventory.length === 0 ? (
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
                                        <span className="text-muted-foreground">{inv.branchName}</span>
                                        <span className="font-medium">{inv.quantity} uds.</span>
                                      </div>
                                    ))}
                                  </div>
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          )}
                          {variant.promotionalPrice ? (
                            <>
                              <span className="text-muted-foreground line-through">{formatCurrency(Number(variant.price))}</span>
                              <span className="font-semibold text-destructive">{formatCurrency(Number(variant.promotionalPrice))}</span>
                            </>
                          ) : (
                            <span className="font-semibold">{formatCurrency(Number(variant.price))}</span>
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
                  <div className="flex h-16 items-center justify-center rounded-md border border-dashed border-border bg-background/20 text-sm text-muted-foreground">
                    {t('products.cardRow.noVariants')}
                  </div>
                )}
              </div>
            )}
          </div>
        </BaseCardExpandable>
      </BaseCard>
      )}

      <BaseCard
        rounded="none"
        hover="muted"
        variant="outline"
        expandable
        layout="row"
        size="sm"
        divided
        padding="none"
        columnGap="none"
        expanded={expanded}
        onExpandedChange={setExpanded}
        className={cn(
          'border-0 shadow-none',
          '*:data-[slot=base-card-content]:border-l-0',
          'md:grid! md:grid-cols-[2fr_1fr_1fr_120px]',
          'xl:grid-cols-[2fr_1fr_1fr_1.5fr_240px]',
          'md:*:data-[slot=base-card-content]:border-l',
        )}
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
            <span className="shrink-0 text-sm font-semibold whitespace-nowrap">
              {startingPrice > 0 ? formatCurrency(startingPrice) : '—'}
            </span>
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
          {inventoryStatus === null ? (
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
          )}
        </BaseCardContent>

        {/* Desktop xl: Col 4 — SKU */}
        <BaseCardContent className="items-center gap-2 justify-center hidden xl:flex">
          <Item
            variant="ghost"
            padding="sm"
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
                  <ArrowUpRight className="h-4 w-4 mr-2" />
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
          <Button
            asChild
            size="icon-sm"
            variant="outline"
            data-row-interactive="true"
            tooltip={t('products.cardRow.viewDetails')}
            aria-label={t('products.cardRow.viewDetails')}
          >
            <Link
              href={`/stores/${subdomain}/products/${product.id}`}
              onClick={(event) => event.stopPropagation()}
            >
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </Button>

          {/* Siempre visible: Expand (útil en desktop también para ver variantes) */}
          <Button
            variant="outline"
            size="icon-sm"
            data-row-interactive="true"
            onClick={(event) => { event.stopPropagation(); setExpanded(v => !v); }}
            aria-label={expanded ? t('products.cardRow.collapseAria') : t('products.cardRow.expandAria')}
          >
            <ChevronDown className={cn("h-4 w-4 transition-transform duration-200", expanded && "rotate-180")} />
          </Button>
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
                      {totalStock} uds.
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
                        className="flex items-center justify-between rounded-none border border-border/50 bg-background/50 p-2 text-sm"
                      >
                        <div className="flex flex-1 flex-wrap items-center gap-2">
                          <Link
                            href={`/stores/${subdomain}/products/${product.id}/variants/${variant.id}`}
                            className="font-mono text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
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

                        <div className="flex shrink-0 items-center gap-3">
                          {variant.totalStock === 0 && variant.inventory.length === 0 ? (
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
                                        <span className="text-muted-foreground">{inv.branchName}</span>
                                        <span className="font-medium">{inv.quantity} uds.</span>
                                      </div>
                                    ))}
                                  </div>
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          )}
                          {variant.promotionalPrice ? (
                            <>
                              <span className="text-muted-foreground line-through">{formatCurrency(Number(variant.price))}</span>
                              <span className="font-semibold text-destructive">{formatCurrency(Number(variant.promotionalPrice))}</span>
                            </>
                          ) : (
                            <span className="font-semibold">{formatCurrency(Number(variant.price))}</span>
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
      </BaseCard>

      {canManageStock && product.variants.length > 0 && (
        <TransferStockDialog
          context={{ type: "product", product }}
          storeId={storeId}
          open={transferOpen}
          onOpenChange={setTransferOpen}
        />
      )}

      <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t(PRODUCT_CARD_ROW_MESSAGES.DELETE_CONFIRM_TITLE)}</DialogTitle>
            <DialogDescription>{t(PRODUCT_CARD_ROW_MESSAGES.DELETE_CONFIRM_DESCRIPTION)}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <CancelButton
              size="sm"
              onClick={() => setIsDeleteOpen(false)}
              disabled={isPendingDelete || isOptimisticallyDeleting}
              label={t(PRODUCT_CARD_ROW_MESSAGES.DELETE_CONFIRM_CANCEL)}
            />
            <Button
              variant="destructive"
              size="sm"
              onClick={handleDelete}
              isLoading={isPendingDelete || isOptimisticallyDeleting}
            >
              {t(PRODUCT_CARD_ROW_MESSAGES.DELETE_CONFIRM_ACTION)}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isDuplicateOpen} onOpenChange={setIsDuplicateOpen} responsive="drawer-mobile">
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>{t(PRODUCT_CARD_ROW_MESSAGES.DUPLICATE_CONFIRM_TITLE)}</DialogTitle>
            <DialogDescription>{t(PRODUCT_CARD_ROW_MESSAGES.DUPLICATE_CONFIRM_DESCRIPTION)}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <CancelButton
              size="sm"
              onClick={() => setIsDuplicateOpen(false)}
              disabled={isPendingDuplicate || isOptimisticallyDuplicating}
              label={t(PRODUCT_CARD_ROW_MESSAGES.DUPLICATE_CONFIRM_CANCEL)}
            />
            <Button
              size="sm"
              onClick={handleDuplicate}
              isLoading={isPendingDuplicate || isOptimisticallyDuplicating}
            >
              {t(PRODUCT_CARD_ROW_MESSAGES.DUPLICATE_CONFIRM_ACTION)}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
