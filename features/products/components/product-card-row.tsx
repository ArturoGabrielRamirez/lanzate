'use client';

import { Duplicate, FloppyDiskIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowRightLeft, ChevronDown, Edit2, Eye, MoreHorizontal, Package, Trash2 } from 'lucide-react';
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
import { Typography } from '@/features/global/components/typography/typography/typography';
import { useIsMobile } from '@/features/global/hooks/use-mobile';
import { deleteProductAction } from '@/features/products/actions/delete-product.action';
import { duplicateProductAction } from '@/features/products/actions/duplicate-product.action';
import { EditProductForm } from '@/features/products/components/edit-form/edit-product-form';
import { ProductTransferButton } from '@/features/products/components/inventory/product-transfer-button';
import { TransferInventoryDialog } from '@/features/products/components/inventory/transfer-inventory-dialog';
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
  DropDrawerSeparator,
  DropDrawerTrigger,
} from '@/features/shadcn/components/ui/dropdrawer';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/features/shadcn/components/ui/tooltip';
import { cn } from '@/features/shadcn/utils/cn';
import { Link, useRouter } from '@/i18n/navigation';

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
 * Follows the TableRows pattern from stories/base-card.stories.tsx.
 * Uses useIsMobile() to drive different BaseCard props and slot usage
 * between mobile (< 1024px) and desktop layouts.
 */
export function ProductCardRow({
  product,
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
  const [isDuplicateOpen, setIsDuplicateOpen] = useState(false);
  const [isPendingDuplicate, startDuplicateTransition] = useTransition();
  const [isOptimisticallyDuplicating, setOptimisticDuplicating] = useOptimistic(false);

  // isMobile is false on SSR/first render — desktop renders first, mobile layout appears after hydration
  const isMobile = useIsMobile();

  const toggleExpanded = React.useCallback(() => {
    setExpanded((prev) => !prev);
  }, []);

  const statusVariants = {
    ACTIVE: 'default',
    DRAFT: 'outline',
    ARCHIVED: 'outline',
  } as const;

  const startingPrice = product.variants.length > 0
    ? Math.min(...product.variants.map(v => Number(v.price)))
    : 0;

  const totalStock = product.variants.reduce((sum, v) => sum + v.totalStock, 0);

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
        grainy
        rounded="md"
        hover="primary"
        expandable
        layout={isMobile ? "column" : "row"}
        size={isMobile ? "md" : "sm"}
        divided={!isMobile}
        padding="none"
        columnGap={isMobile ? 'sm' : 'none'}
        expanded={expanded}
        onExpandedChange={setExpanded}
        className={!isMobile ? "!grid grid-cols-[2fr_1fr_1fr_1fr_80px] xl:grid-cols-[2fr_1fr_1fr_1fr_1.5fr_290px]" : undefined}
      >
        <BaseCardHeader
          className='max-md:pb-0'
          title={(
            <Link
              href={`/stores/${subdomain}/products/${product.id}`}
              data-row-interactive="true"
              className="hover:underline"
              onClick={(e) => e.stopPropagation()}
            >
              {product.name}
            </Link>
          )}
          description={product.brand || t('products.cardRow.noBrand')}
          action={isMobile && (
            <Typography variant='large' className='font-bold'>
              ${startingPrice.toFixed(2)}
            </Typography>
          )}
          icon={(
            <Avatar
              shape='square'
              src={product.images?.[0] ? product.images.find(img => img.isPrimary)?.url || product.images[0].url : ""}
              alt={product.name}
              fallback={<Package className="h-5 w-5 text-muted-foreground" />}
            >
              <Package />
            </Avatar>
          )}
        />

        {!isMobile && (
          <BaseCardContent className="flex items-center justify-center">
            <span className="text-sm font-semibold">
              {startingPrice > 0 ? `$${startingPrice.toFixed(2)}` : "—"}
            </span>
          </BaseCardContent>
        )}

        {!isMobile && (
          <BaseCardContent className="flex items-center justify-center">
            <Badge variant={statusVariants[product.status]} size="sm" >
              {t(PRODUCT_STATUS_MESSAGES[product.status])}
            </Badge>
          </BaseCardContent>
        )}

        {!isMobile && (
          <BaseCardContent className="flex items-center justify-center">
            {inventoryStatus === 'OUT_OF_STOCK' ? (
              <Badge variant="destructive" size="sm">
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
        )}

        {!isMobile && (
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
        )}

        <BaseCardFooter align={isMobile ? "end" : "center"} className="w-auto flex-none lg:gap-2 xl:flex lg:grid md:grid-cols-3 max-md:pt-0 gap-2">
          <DropDrawer>
            <DropDrawerTrigger asChild>
              <Button
                data-row-interactive="true"
                size="icon-xs"
                variant="outline"
                aria-label={t('products.cardRow.moreActionsAria')}
                onClick={(event) => event.stopPropagation()}
                className='xl:hidden'
              >
                <MoreHorizontal className="h-3.5 w-3.5" />
              </Button>
            </DropDrawerTrigger>
            <DropDrawerContent>
              <DropDrawerGroup>
                <EditProductForm
                  productId={product.id}
                  storeId={storeId}
                  trigger={(
                    <DropDrawerItem>
                      <div className='flex items-center gap-1'>
                        <Edit2 />
                        {t('products.cardRow.edit')}
                      </div>
                    </DropDrawerItem>
                  )}
                />
                <DropDrawerItem onClick={handleView}>
                  <div className='flex items-center gap-1'>
                    <Eye />
                    {t('products.cardRow.viewDetails')}
                  </div>
                </DropDrawerItem>
                <DropDrawerItem onClick={() => setIsDuplicateOpen(true)}>
                  <div className='flex items-center gap-1'>
                    <HugeiconsIcon icon={Duplicate} />
                    {t('products.cardRow.duplicate')}
                  </div>
                </DropDrawerItem>
              </DropDrawerGroup>
              <DropDrawerSeparator />
              <DropDrawerGroup>
                <DropDrawerItem onSelect={() => setTransferOpen(true)}>
                  <div className='flex items-center gap-1'>
                    <ArrowRightLeft />
                    {t('products.cardRow.transferStock')}
                  </div>
                </DropDrawerItem>
              </DropDrawerGroup>
              <DropDrawerSeparator />
              <DropDrawerGroup>
                <DropDrawerItem onClick={handleArchive}>
                  <div className='flex items-center gap-1'>
                    <HugeiconsIcon icon={FloppyDiskIcon} />
                    {t('products.cardRow.archive')}
                  </div>
                </DropDrawerItem>
                <DropDrawerItem variant="destructive" onSelect={() => setIsDeleteOpen(true)}>
                  <div className='flex items-center gap-1'>
                    <Trash2 className='text-destructive' />
                    {t('products.cardRow.delete')}
                  </div>
                </DropDrawerItem>
              </DropDrawerGroup>
            </DropDrawerContent>
          </DropDrawer>
          <>
            <EditProductForm
              productId={product.id}
              storeId={storeId}
              trigger={(
                <Button
                  size="icon-xs"
                  variant="outline"
                  data-row-interactive="true"
                  tooltip={t('products.cardRow.edit')}
                  aria-label={t('products.cardRow.editAria')}
                  className='hidden xl:flex'
                  onClick={(event) => event.stopPropagation()}
                >
                  <Edit2 />
                </Button>
              )}
            />
            <Button
              asChild
              size="icon-xs"
              variant="outline"
              data-row-interactive="true"
              tooltip={t('products.cardRow.viewDetails')}
              aria-label={t('products.cardRow.viewDetails')}
              className='hidden xl:flex'
            >
              <Link
                href={`/stores/${subdomain}/products/${product.id}`}
                onClick={(event) => event.stopPropagation()}
              >
                <Eye />
              </Link>
            </Button>
            <Button
              size="icon-xs"
              variant="outline"
              data-row-interactive="true"
              tooltip={t('products.cardRow.duplicate')}
              onClick={(event) => { event.stopPropagation(); setIsDuplicateOpen(true); }}
              aria-label={t('products.cardRow.duplicate')}
              className='hidden xl:flex'
              isLoading={isPendingDuplicate || isOptimisticallyDuplicating}
              disabled={isPendingDuplicate || isOptimisticallyDuplicating}
            >
              <HugeiconsIcon icon={Duplicate} />
            </Button>
            <Button
              size="icon-xs"
              variant="outline"
              data-row-interactive="true"
              tooltip={t('products.cardRow.transferStock')}
              onClick={(event) => { event.stopPropagation(); setTransferOpen(true); }}
              aria-label={t('products.cardRow.transferStock')}
              className='hidden xl:flex'
            >
              <ArrowRightLeft />
            </Button>
            <Button
              size="icon-xs"
              variant="outline"
              data-row-interactive="true"
              tooltip={t('products.cardRow.delete')}
              onClick={(event) => { event.stopPropagation(); setIsDeleteOpen(true); }}
              aria-label={t('products.cardRow.delete')}
              className='hidden xl:flex'
            >
              <Trash2 />
            </Button>
          </>
          <Button
            variant="outline"
            size="icon-xs"
            data-row-interactive="true"
            onClick={(event) => {
              event.stopPropagation();
              toggleExpanded();
            }}
            className={cn('transition-transform duration-200', expanded && 'rotate-180')}
            aria-label={expanded ? t('products.cardRow.collapseAria') : t('products.cardRow.expandAria')}
          >
            <ChevronDown className="h-4 w-4" />
          </Button>
        </BaseCardFooter>

        <BaseCardExpandable>
          <div className="bg-muted/30 px-4 py-4">
            {isSimpleProduct ? (
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {t('products.cardRow.simpleProduct')}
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
                    {t('products.cardRow.viewVariant')} →
                  </Link>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {t('products.cardRow.variantsTitle')} · {product.variants.length}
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
                            <Badge variant="destructive" size="sm">{t('products.cardRow.outOfStock')}</Badge>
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
                                aria-label={t('products.cardRow.transferStockAria', { name: variant.sku })}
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
                    {t('products.cardRow.noVariants')}
                  </div>
                )}
              </div>
            )}
          </div>
        </BaseCardExpandable>
      </BaseCard>

      <ProductTransferButton
        product={product}
        storeId={storeId}
        open={transferOpen}
        onOpenChange={setTransferOpen}
      />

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

      <Dialog open={isDuplicateOpen} onOpenChange={setIsDuplicateOpen} responsive="drawer-mobile">
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>{t(PRODUCT_CARD_ROW_MESSAGES.DUPLICATE_CONFIRM_TITLE)}</DialogTitle>
            <DialogDescription>{t(PRODUCT_CARD_ROW_MESSAGES.DUPLICATE_CONFIRM_DESCRIPTION)}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsDuplicateOpen(false)}
              disabled={isPendingDuplicate || isOptimisticallyDuplicating}
            >
              {t(PRODUCT_CARD_ROW_MESSAGES.DUPLICATE_CONFIRM_CANCEL)}
            </Button>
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
