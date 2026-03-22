'use client';

import { Duplicate, FloppyDiskIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowRightLeft, ChevronDown, Copy, Edit, Edit2, Eye, MoreHorizontal, Package, Trash2 } from 'lucide-react';
import NextImage from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import React, { useOptimistic, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { Badge } from '@/features/global/components/badge/badge';
import {
  BaseCard,
  BaseCardContent,
  BaseCardExpandable,
  BaseCardFooter,
  BaseCardHeader,
} from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog';
import { deleteProductAction } from '@/features/products/actions/delete-product.action';
import { ProductTransferButton } from '@/features/products/components/inventory/product-transfer-button';
import { TransferInventoryDialog } from '@/features/products/components/inventory/transfer-inventory-dialog';
import {
  INVENTORY_STATUS_MESSAGES,
  PRODUCT_CARD_ROW_MESSAGES,
  PRODUCT_ERROR_MESSAGES,
  PRODUCT_STATUS_MESSAGES,
} from '@/features/products/constants';
import type { ProductCardRowProps } from '@/features/products/types';
import {
  DropDrawer,
  DropDrawerContent,
  DropDrawerGroup,
  DropDrawerItem,
  DropDrawerSeparator,
  DropDrawerTrigger,
} from '@/features/shadcn/components/ui/dropdrawer';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/features/shadcn/components/ui/tooltip';
import { cn } from '@/features/shadcn/utils/cn';

/**
 * ProductCardRow Component
 *
 * Single product row using BaseCard with layout="row".
 * Displays product information in a table-like row format with:
 * - Checkbox for bulk selection
 * - Product image and name
 * - SKU with copy-to-clipboard
 * - Status badge
 * - Price display (with promotional pricing)
 * - Stock quantity and inventory status
 * - Action buttons (edit, more options)
 *
 * Follows the TableRows pattern from stories/base-card.stories.tsx
 */
export function ProductCardRow({
  product,
  isSelected,
  onToggleSelect,
  storeId,
  subdomain,
}: ProductCardRowProps) {
  const t = useTranslations();
  const router = useRouter();
  const [expanded, setExpanded] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isPendingDelete, startDeleteTransition] = useTransition();
  const [isOptimisticallyDeleting, setOptimisticDeleting] = useOptimistic(false);
  const toggleExpanded = React.useCallback(() => {
    setExpanded((prev) => !prev);
  }, []);
  // Status badge variant mapping
  const statusVariants = {
    ACTIVE: 'default',
    DRAFT: 'outline',
    ARCHIVED: 'outline',
  } as const;

  // Calculate starting price from variants
  const startingPrice = product.variants.length > 0
    ? Math.min(...product.variants.map(v => Number(v.price)))
    : 0;

  const totalStock = product.variants.reduce((sum, v) => sum + v.totalStock, 0);

  // Determine inventory status
  const getInventoryStatus = (stock: number) => {
    if (stock === 0) return 'OUT_OF_STOCK';
    if (stock < 10) return 'LOW_STOCK';
    return 'IN_STOCK';
  };

  const inventoryStatus = getInventoryStatus(totalStock);

  const inventoryBadgeVariants = {
    IN_STOCK: 'default',
    LOW_STOCK: 'secondary',
    OUT_OF_STOCK: 'destructive',
  } as const;

  const firstVariantSku = product.variants[0]?.sku ?? null;

  const isSimpleProduct =
    product.variants.length === 1 &&
    (!product.variants[0].attributeValues || product.variants[0].attributeValues.length === 0);

  const handleCopySKU = async () => {
    if (firstVariantSku) {
      await navigator.clipboard.writeText(firstVariantSku);
    }
  };

  const handleEdit = () => {
    console.log('Edit product:', product.id);
  };

  // Handle dropdown actions
  const handleView = () => {
    router.push(`/stores/${subdomain}/products/${product.id}`);
  };

  const handleDuplicate = () => {
    console.log('Duplicate product:', product.id);
  };

  const handleArchive = () => {
    console.log('Archive product:', product.id);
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
      router.refresh();
    });
  };

  return (
    <>
      <BaseCard
        layout="row"
        divided
        size="sm"
        variant="default"
        hover="primary"
        columnGap="none"
        className={cn(
          'rounded-lg',
          '[&>[data-slot=base-card-content]]:border-l-0',
          '[&>[data-slot=base-card-footer]]:border-l-0',
          'md:[&>[data-slot=base-card-content]]:border-l',
          'md:[&>[data-slot=base-card-footer]]:border-l',
        )}
        expandable
        expanded={expanded}
        onExpandedChange={setExpanded}
      >
        {/* Column 0: Expand toggle */}
        <BaseCardContent className="hidden w-10 flex-none items-center justify-center p-0! md:flex">
          <Button
            size="icon-sm"
            variant="ghost"
            data-row-interactive="true"
            onClick={(event) => {
              event.stopPropagation();
              toggleExpanded();
            }}
            className={cn('transition-transform duration-200', expanded && 'rotate-180')}
            aria-label={expanded ? t("products.cardRow.collapseAria") : t("products.cardRow.expandAria")}
          >
            <ChevronDown className="h-4 w-4" />
          </Button>
        </BaseCardContent>

        {/* Mobile: compact row layout (tap anywhere to expand) */}
        <BaseCardContent
          className="flex w-full flex-none basis-full cursor-pointer items-center gap-3 md:hidden"
          role="button"
          tabIndex={0}
          aria-expanded={expanded}
          aria-label={expanded ? t("products.cardRow.collapseRowAria") : t("products.cardRow.expandRowAria")}
          onClick={(event) => {
            const target = event.target as HTMLElement | null;
            if (target?.closest('[data-row-interactive="true"]')) return;
            toggleExpanded();
          }}
          onKeyDown={(event) => {
            const target = event.target as HTMLElement | null;
            if (target?.closest('[data-row-interactive="true"]')) return;
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            toggleExpanded();
          }}
        >
          <div className="flex items-center gap-3">
            <input
              data-row-interactive="true"
              type="checkbox"
              checked={isSelected}
              onClick={(event) => event.stopPropagation()}
              onChange={() => onToggleSelect(product.id)}
              className="hidden md:block h-4 w-4 rounded border-border bg-background text-primary focus:ring-2 focus:ring-primary focus:ring-offset-0"
              aria-label={t('products.cardRow.selectAria', { name: product.name })}
            />

            <div className="relative h-10 w-10 overflow-hidden rounded-md bg-muted">
              {product.images?.[0] ? (
                <NextImage
                  src={product.images.find(img => img.isPrimary)?.url || product.images[0].url}
                  alt={product.name}
                  fill
                  className="object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center">
                  <Package className="h-5 w-5 text-muted-foreground" />
                </div>
              )}
            </div>
          </div>

          <div className="min-w-0 flex-1 flex flex-col">
            <div className="flex min-w-0 items-start justify-between gap-2">
              <div className="min-w-0">
                <Link
                  href={`/stores/${subdomain}/products/${product.id}`}
                  data-row-interactive="true"
                  className="block truncate text-sm font-semibold leading-tight text-foreground hover:underline"
                  onClick={(e) => e.stopPropagation()}
                >
                  {product.name}
                </Link>
                <div className="truncate text-xs text-muted-foreground leading-snug">
                  {product.brand || t("products.cardRow.noBrand")}
                </div>
              </div>

              <div className="shrink-0 text-right">
                {startingPrice > 0 ? (
                  <div className="text-sm font-semibold">${startingPrice.toFixed(2)}</div>
                ) : (
                  <div className="text-sm text-muted-foreground">—</div>
                )}
              </div>
            </div>

            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              <Badge variant={statusVariants[product.status]} size="sm">
                {t(PRODUCT_STATUS_MESSAGES[product.status])}
              </Badge>

              {inventoryStatus === 'OUT_OF_STOCK' ? (
                <Badge variant="destructive" size="sm">
                  {t(INVENTORY_STATUS_MESSAGES.OUT_OF_STOCK)}
                </Badge>
              ) : inventoryStatus === 'LOW_STOCK' ? (
                <Badge variant={inventoryBadgeVariants.LOW_STOCK} size="sm">
                  {t(INVENTORY_STATUS_MESSAGES.LOW_STOCK)}
                </Badge>
              ) : (
                <span className="text-xs text-muted-foreground">{t('products.cardRow.unitsAbbr', { count: totalStock })}</span>
              )}
            </div>

            <div className="mt-1 flex items-center justify-end gap-2">
              <DropDrawer>
                <DropDrawerTrigger asChild>
                  <Button
                    data-row-interactive="true"
                    size="icon-sm"
                    variant="outline"
                    aria-label={t("products.cardRow.moreActionsAria")}
                    onClick={(event) => event.stopPropagation()}
                  >
                    <MoreHorizontal className="h-3.5 w-3.5" />
                  </Button>
                </DropDrawerTrigger>
                <DropDrawerContent>
                  <DropDrawerGroup>
                    <DropDrawerItem onClick={handleEdit}>{t("products.cardRow.edit")}</DropDrawerItem>
                    <DropDrawerItem onClick={handleView}>{t("products.cardRow.viewDetails")}</DropDrawerItem>
                    <DropDrawerItem onClick={handleDuplicate}>{t("products.cardRow.duplicate")}</DropDrawerItem>
                  </DropDrawerGroup>
                  <DropDrawerSeparator />
                  <DropDrawerGroup>
                    <DropDrawerItem onSelect={() => setTransferOpen(true)}>
                      <ArrowRightLeft className="h-3.5 w-3.5 mr-2" />
                      {t("products.cardRow.transferStock")}
                    </DropDrawerItem>
                  </DropDrawerGroup>
                  <DropDrawerSeparator />
                  <DropDrawerGroup>
                    <DropDrawerItem onClick={handleArchive}>{t("products.cardRow.archive")}</DropDrawerItem>
                    <DropDrawerItem variant="destructive" onSelect={() => setIsDeleteOpen(true)}>{t("products.cardRow.delete")}</DropDrawerItem>
                  </DropDrawerGroup>
                </DropDrawerContent>
              </DropDrawer>

              <ChevronDown
                aria-hidden="true"
                className={cn('h-4 w-4 text-muted-foreground transition-transform duration-200', expanded && 'rotate-180')}
              />
            </div>
          </div>
        </BaseCardContent>

        {/* Column 1: Product info with checkbox, image, name, brand */}
        <BaseCardHeader
          className="hidden md:flex"
          icon={
            <div className="flex items-center gap-3">
              {/* Checkbox for bulk selection */}
              <input
                data-row-interactive="true"
                type="checkbox"
                checked={isSelected}
                onClick={(event) => event.stopPropagation()}
                onChange={() => onToggleSelect(product.id)}
                className="h-4 w-4 rounded border-border bg-background text-primary focus:ring-2 focus:ring-primary focus:ring-offset-0"
                aria-label={t('products.cardRow.selectAria', { name: product.name })}
              />

              {/* Product image or placeholder */}
              <div className="relative h-10 w-10 overflow-hidden rounded-md bg-muted">
                {product.images?.[0] ? (
                  <NextImage
                    src={product.images.find(img => img.isPrimary)?.url || product.images[0].url}
                    alt={product.name}
                    fill
                    className="object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center">
                    <Package className="h-5 w-5 text-muted-foreground" />
                  </div>
                )}
              </div>
            </div>
          }
          title={
            <Link
              href={`/stores/${subdomain}/products/${product.id}`}
              data-row-interactive="true"
              className="hover:underline"
              onClick={(e) => e.stopPropagation()}
            >
              {product.name}
            </Link>
          }
          description={product.brand || t("products.cardRow.noBrand")}
        />

        {/* Column 2: SKU with copy button */}
        <BaseCardContent className="hidden items-center gap-2 md:flex">
          {firstVariantSku ? (
            <>
              <div className="flex flex-col">
                <span className="font-mono text-xs text-foreground">{firstVariantSku}</span>
                {product.variants.length > 1 && (
                  <span className="text-xs text-muted-foreground">{t('products.cardRow.moreVariants', { count: product.variants.length - 1 })}</span>
                )}
              </div>
              <Button
                size="icon-sm"
                variant="ghost"
                data-row-interactive="true"
                onClick={handleCopySKU}
                onMouseDown={(event) => event.stopPropagation()}
                aria-label={t("products.cardRow.copySkuAria")}
              >
                <Copy className="h-3.5 w-3.5" />
              </Button>
            </>
          ) : (
            <span className="text-sm text-muted-foreground">—</span>
          )}
        </BaseCardContent>

        {/* Column 3: Status badge */}
        <BaseCardContent className="hidden items-center justify-center md:flex">
          <Badge variant={statusVariants[product.status]} size="sm">
            {t(PRODUCT_STATUS_MESSAGES[product.status])}
          </Badge>
        </BaseCardContent>

        {/* Column 4: Price display */}
        <BaseCardContent className="hidden flex-col md:flex">
          {startingPrice > 0 ? (
            <span className="text-sm font-semibold">
              ${startingPrice.toFixed(2)}
            </span>
          ) : (
            <span className="text-sm text-muted-foreground">—</span>
          )}
        </BaseCardContent>

        {/* Column 5: Stock quantity and status */}
        <BaseCardContent className="hidden items-center justify-center md:flex">
          {inventoryStatus === 'OUT_OF_STOCK' ? (
            <Badge variant="destructive" size="sm">
              {t(INVENTORY_STATUS_MESSAGES.OUT_OF_STOCK)}
            </Badge>
          ) : (
            <>
              <span className="text-sm text-foreground">{totalStock} uds.</span>
              {inventoryStatus === 'LOW_STOCK' && (
                <Badge variant={inventoryBadgeVariants.LOW_STOCK} size="sm">
                  {t(INVENTORY_STATUS_MESSAGES.LOW_STOCK)}
                </Badge>
              )}
            </>
          )}
        </BaseCardContent>

        {/* Column 6 (Footer): Actions */}
        <BaseCardFooter align="end" className="hidden w-auto flex-none gap-2 md:flex">
          {/* Edit button */}
          <Button
            size="icon"
            variant="outline"
            data-row-interactive="true"
            onClick={(event) => {
              event.stopPropagation();
              handleEdit();
            }}
            aria-label={t("products.cardRow.editAria")}
          >
            <Edit />
          </Button>

          {/* More actions dropdrawer */}
          <DropDrawer>
            <DropDrawerTrigger asChild>
              <Button
                data-row-interactive="true"
                size="icon"
                variant="outline"
                aria-label={t("products.cardRow.moreActionsAria")}
                onClick={(event) => event.stopPropagation()}
              >
                <MoreHorizontal className="h-3.5 w-3.5" />
              </Button>
            </DropDrawerTrigger>
            <DropDrawerContent>
              <DropDrawerGroup>
                <DropDrawerItem onClick={handleEdit}>
                  <div className='flex items-center gap-1'>
                    <Edit2 />
                    {t("products.cardRow.edit")}
                  </div>
                </DropDrawerItem>
                <DropDrawerItem onClick={handleView}>
                  <div className='flex items-center gap-1'>
                    <Eye />
                    {t("products.cardRow.viewDetails")}
                  </div>
                </DropDrawerItem>
                <DropDrawerItem onClick={handleDuplicate}>
                  <div className='flex items-center gap-1'>
                    <HugeiconsIcon icon={Duplicate}/>
                    {t("products.cardRow.duplicate")}
                  </div>
                </DropDrawerItem>
              </DropDrawerGroup>
              <DropDrawerSeparator />
              <DropDrawerGroup>
                <DropDrawerItem onSelect={() => setTransferOpen(true)}>
                  <div className='flex items-center gap-1'>
                    <ArrowRightLeft />
                    {t("products.cardRow.transferStock")}
                  </div>
                </DropDrawerItem>
              </DropDrawerGroup>
              <DropDrawerSeparator />
              <DropDrawerGroup>
                <DropDrawerItem onClick={handleArchive}>
                  <div className='flex items-center gap-1'>
                    <HugeiconsIcon icon={FloppyDiskIcon} />
                    {t("products.cardRow.archive")}
                  </div>
                </DropDrawerItem>
                <DropDrawerItem variant="destructive" onSelect={() => setIsDeleteOpen(true)}>
                  <div className='flex items-center gap-1'>
                    <Trash2 className='text-destructive' />
                    {t("products.cardRow.delete")}
                  </div>
                </DropDrawerItem>
              </DropDrawerGroup>
            </DropDrawerContent>
          </DropDrawer>
        </BaseCardFooter>

        {/* Expandable Section */}
        <BaseCardExpandable>
          <div className="bg-muted/30 px-4 py-4">
            {isSimpleProduct ? (
              /* Simple product: show SKU + Stock once, link to variant detail */
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {t("products.cardRow.simpleProduct")}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-md border border-border/50 bg-background/50 p-2">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      SKU
                    </div>
                    <div className="mt-1 font-mono text-xs text-foreground">
                      {firstVariantSku ?? '—'}
                    </div>
                  </div>
                  <div className="rounded-md border border-border/50 bg-background/50 p-2">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Stock
                    </div>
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
                    {t("products.cardRow.viewVariant")} →
                  </Link>
                )}
              </div>
            ) : (
              /* Product with variants: show variants list without duplicate SKU/Stock header */
              <div className="flex flex-col gap-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {t("products.cardRow.variantsTitle")} · {product.variants.length}
                </h4>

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
                          {variant.totalStock === 0 ? (
                            <Badge variant="destructive" size="sm">{t("products.cardRow.outOfStock")}</Badge>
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
                              <span className="text-muted-foreground line-through">${variant.price.toFixed(2)}</span>
                              <span className="font-semibold text-destructive">${variant.promotionalPrice.toFixed(2)}</span>
                            </>
                          ) : (
                            <span className="font-semibold">${variant.price.toFixed(2)}</span>
                          )}
                          <TransferInventoryDialog
                            variantId={variant.id}
                            storeId={storeId}
                            trigger={
                              <Button
                                size="icon-sm"
                                variant="ghost"
                                data-row-interactive="true"
                                aria-label={t("products.cardRow.transferStockAria", { name: variant.sku })}
                              >
                                <ArrowRightLeft className="h-3.5 w-3.5" />
                              </Button>
                            }
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex h-16 items-center justify-center rounded-md border border-dashed border-border bg-background/20 text-sm text-muted-foreground">
                    {t("products.cardRow.noVariants")}
                  </div>
                )}
              </div>
            )}
          </div>
        </BaseCardExpandable>
      </BaseCard>

      {/* Controlled transfer dialog — rendered outside DropDrawer to avoid Radix auto-close conflict */}
      <ProductTransferButton
        product={product}
        storeId={storeId}
        open={transferOpen}
        onOpenChange={setTransferOpen}
      />

      {/* Delete confirmation dialog */}
      <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t(PRODUCT_CARD_ROW_MESSAGES.DELETE_CONFIRM_TITLE)}</DialogTitle>
            <DialogDescription>{t(PRODUCT_CARD_ROW_MESSAGES.DELETE_CONFIRM_DESCRIPTION)}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsDeleteOpen(false)}
              disabled={isPendingDelete || isOptimisticallyDeleting}
            >
              {t(PRODUCT_CARD_ROW_MESSAGES.DELETE_CONFIRM_CANCEL)}
            </Button>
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
    </>
  );
}
