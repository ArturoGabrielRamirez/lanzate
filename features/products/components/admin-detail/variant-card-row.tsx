'use client';

import { ArrowRight, MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useOptimistic, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { Badge } from '@/features/global/components/badge/badge';
import {
  BaseCard,
  BaseCardContent,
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
import { deleteProductBySubdomainAction } from '@/features/products/actions/delete-product-by-subdomain.action';
import { deleteVariantAction } from '@/features/products/actions/delete-variant.action';
import { EditVariantDialog } from '@/features/products/components/variant-form/edit-variant-dialog';
import {
  INVENTORY_STATUS_MESSAGES,
  PRODUCT_CARD_ROW_MESSAGES,
  PRODUCT_ERROR_MESSAGES,
  VARIANT_DETAIL_MESSAGES,
} from '@/features/products/constants';
import type { VariantCardRowProps } from '@/features/products/types/components';
import { getInventoryStatus } from '@/features/products/utils';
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
import { Link } from '@/i18n/navigation';

/**
 * VariantCardRow
 *
 * Single variant displayed as a BaseCard row, mirroring the ProductCardRow pattern.
 * Columns: Variant name | SKU | Price | Stock | Actions
 *
 * Delete behavior:
 * - isLastVariant=true  → "Delete product" (deleteProductBySubdomainAction) → redirect to products list
 * - isLastVariant=false → "Delete variant" (deleteVariantAction) → router.refresh()
 */
export function VariantCardRow({ variant, storeId, productId, subdomain, isLastVariant }: VariantCardRowProps) {
  const t = useTranslations();
  const router = useRouter();

  const inventoryStatus = getInventoryStatus(variant.totalStock);

  const variantLabel =
    variant.attributeValues.length > 0
      ? variant.attributeValues.map((av) => `${av.attribute.name}: ${av.value}`).join(' / ')
      : variant.sku;

  const href = `/stores/${subdomain}/products/${productId}/variants/${variant.id}`;

  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isPendingDelete, startDeleteTransition] = useTransition();
  const [isOptimisticallyDeleting, setOptimisticDeleting] = useOptimistic(false);

  function handleDelete() {
    startDeleteTransition(async () => {
      setOptimisticDeleting(true);

      if (isLastVariant) {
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
        router.refresh();
      }
    });
  }

  const deleteTitle = isLastVariant
    ? t(PRODUCT_CARD_ROW_MESSAGES.DELETE_CONFIRM_TITLE)
    : t(VARIANT_DETAIL_MESSAGES.DELETE_CONFIRM_TITLE);

  const deleteDescription = isLastVariant
    ? t(PRODUCT_CARD_ROW_MESSAGES.DELETE_CONFIRM_DESCRIPTION)
    : t(VARIANT_DETAIL_MESSAGES.DELETE_CONFIRM_DESCRIPTION);

  const deleteCancel = isLastVariant
    ? t(PRODUCT_CARD_ROW_MESSAGES.DELETE_CONFIRM_CANCEL)
    : t(VARIANT_DETAIL_MESSAGES.DELETE_CANCEL);

  const deleteConfirm = t(VARIANT_DETAIL_MESSAGES.DELETE_CONFIRM_ACTION);

  const deleteLabel = isLastVariant
    ? t(PRODUCT_CARD_ROW_MESSAGES.DELETE)
    : t(VARIANT_DETAIL_MESSAGES.DELETE_BUTTON);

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
      >
        {/* Column 1: Variant name (attr combination) */}
        <BaseCardHeader
          className='hidden'
          title={
            <Link href={href} className="font-semibold text-base hover:underline">
              {variantLabel}
            </Link>
          }
          description={variant.barcode ? `${t(PRODUCT_CARD_ROW_MESSAGES.BARCODE_LABEL)}: ${variant.barcode}` : undefined}
        />

        {/* Column 2: SKU */}
        <BaseCardContent className="hidden items-center md:flex">
          <span className="font-mono text-xs text-muted-foreground">{variant.sku}</span>
        </BaseCardContent>

        {/* Column 3: Price */}
        <BaseCardContent className="hidden items-center md:flex">
          {variant.promotionalPrice ? (
            <div className="flex flex-col">
              <span className="text-xs text-muted-foreground line-through">
                ${variant.price.toFixed(2)}
              </span>
              <span className="text-lg font-bold text-primary">
                ${variant.promotionalPrice.toFixed(2)}
              </span>
            </div>
          ) : (
            <span className="text-lg font-bold text-primary">${variant.price.toFixed(2)}</span>
          )}
        </BaseCardContent>

        {/* Column 4: Stock */}
        <BaseCardContent className="hidden items-center md:flex">
          {inventoryStatus === 'OUT_OF_STOCK' ? (
            <Badge variant="destructive" size="md">
              {t(INVENTORY_STATUS_MESSAGES.OUT_OF_STOCK)}
            </Badge>
          ) : inventoryStatus === 'LOW_STOCK' ? (
            <Badge variant="outline" size="md">
              {t(INVENTORY_STATUS_MESSAGES.LOW_STOCK)} ({variant.totalStock})
            </Badge>
          ) : (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="cursor-default">
                    <Badge variant="secondary" size="md">
                      {t(PRODUCT_CARD_ROW_MESSAGES.UNITS_ABBR, { count: variant.totalStock })}
                    </Badge>
                  </span>
                </TooltipTrigger>
                {variant.inventory.length > 0 && (
                  <TooltipContent side="left">
                    <div className="flex flex-col gap-1">
                      {variant.inventory.map((inv) => (
                        <div key={inv.branchName} className="flex justify-between gap-4">
                          <span className="text-muted-foreground">{inv.branchName}</span>
                          <span className="font-medium">{t(PRODUCT_CARD_ROW_MESSAGES.UNITS_ABBR, { count: inv.quantity })}</span>
                        </div>
                      ))}
                    </div>
                  </TooltipContent>
                )}
              </Tooltip>
            </TooltipProvider>
          )}
        </BaseCardContent>

        {/* Column 5 (Footer): Actions */}
        <BaseCardFooter align="end" className="hidden w-auto flex-none gap-2 md:flex">
          <Button
            size="icon"
            variant="outline"
            asChild
            aria-label={t(PRODUCT_CARD_ROW_MESSAGES.VIEW_VARIANT)}
          >
            <Link href={href}>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>

          <EditVariantDialog
            variantId={variant.id}
            storeId={storeId}
            productId={productId}
            onSuccess={() => router.refresh()}
            trigger={
              <Button
                size="icon"
                variant="outline"
                aria-label={t(PRODUCT_CARD_ROW_MESSAGES.EDIT_ARIA)}
              >
                <Pencil className="h-3.5 w-3.5" />
              </Button>
            }
          />

          <Button
            size="icon"
            variant="outline"
            aria-label={deleteLabel}
            onClick={() => setIsDeleteOpen(true)}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </BaseCardFooter>

        {/* Mobile compact row */}
        <BaseCardContent className="flex w-full flex-none basis-full items-center justify-between gap-3 md:hidden">
          {/* Left: Variant label + SKU + stock badge */}
          <div className="min-w-0 flex-1 flex flex-col gap-1 items-start">
            <Link href={href} className="truncate font-semibold text-sm hover:underline block">
              {variantLabel}
            </Link>
            <span className="font-mono text-[11px] text-muted-foreground truncate block">
              {variant.sku}
            </span>
            {inventoryStatus === 'OUT_OF_STOCK' ? (
              <Badge variant="destructive" size="md">
                {t(INVENTORY_STATUS_MESSAGES.OUT_OF_STOCK)}
              </Badge>
            ) : inventoryStatus === 'LOW_STOCK' ? (
              <Badge variant="outline" size="md">
                {t(INVENTORY_STATUS_MESSAGES.LOW_STOCK)} ({variant.totalStock})
              </Badge>
            ) : (
              <Badge variant="secondary" size="md">
                {t(PRODUCT_CARD_ROW_MESSAGES.UNITS_ABBR, { count: variant.totalStock })}
              </Badge>
            )}
          </div>
          {/* Right: price + three-dots + arrow */}
          <div className="flex shrink-0 items-center gap-1">
            <span className="text-lg font-bold text-primary mr-1">
              ${(variant.promotionalPrice ?? variant.price).toFixed(2)}
            </span>

            <DropDrawer>
              <DropDrawerTrigger asChild>
                <Button size="icon" variant="ghost" className="h-7 w-7" aria-label={t(PRODUCT_CARD_ROW_MESSAGES.MORE_ACTIONS_ARIA)}>
                  <MoreHorizontal className="h-3.5 w-3.5" />
                </Button>
              </DropDrawerTrigger>
              <DropDrawerContent>
                <DropDrawerGroup>
                  <DropDrawerItem asChild>
                    <Link href={href} className="flex items-center gap-2">
                      <ArrowRight className="h-3.5 w-3.5" />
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
                <DropDrawerSeparator />
                <DropDrawerGroup>
                  <DropDrawerItem variant="destructive" onSelect={() => setIsDeleteOpen(true)}>
                    <Trash2 className="h-3.5 w-3.5 text-destructive" />
                    {deleteLabel}
                  </DropDrawerItem>
                </DropDrawerGroup>
              </DropDrawerContent>
            </DropDrawer>

            <Button size="icon" variant="ghost" asChild className="h-7 w-7">
              <Link href={href}>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        </BaseCardContent>
      </BaseCard>

      <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>{deleteTitle}</DialogTitle>
            <DialogDescription>{deleteDescription}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsDeleteOpen(false)}
              disabled={isPendingDelete || isOptimisticallyDeleting}
            >
              {deleteCancel}
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleDelete}
              isLoading={isPendingDelete || isOptimisticallyDeleting}
            >
              {deleteConfirm}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
