'use client';

import { ArrowRight, MoreHorizontal, Package, Pencil, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useOptimistic, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { Avatar } from '@/features/global/components/avatar/avatar';
import { Badge } from '@/features/global/components/badge/badge';
import {
  BaseCard,
  BaseCardContent,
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
import { Typography } from '@/features/global/components/typography/typography/typography';
import { useIsMobile } from '@/features/global/hooks/use-mobile';
import { formatCurrency } from '@/features/global/utils/format-currency';
import { deleteProductBySubdomainAction } from '@/features/products/actions/delete-product-by-subdomain.action';
import { deleteVariantAction } from '@/features/products/actions/delete-variant.action';
import { EditVariantDialog } from '@/features/products/components/variant-form/edit-variant-dialog';
import {
  INVENTORY_STATUS_MESSAGES,
  PRODUCT_CARD_ROW_MESSAGES,
  PRODUCT_ERROR_MESSAGES,
  PRODUCT_SUCCESS_MESSAGES,
  VARIANT_DETAIL_MESSAGES,
} from '@/features/products/constants';
import type { VariantCardRowProps } from '@/features/products/types/components';
import { getInventoryStatus, isSimpleProductVariant } from '@/features/products/utils';
import {
  DropDrawer,
  DropDrawerContent,
  DropDrawerGroup,
  DropDrawerItem,
  DropDrawerSeparator,
  DropDrawerTrigger,
} from '@/features/shadcn/components/ui/dropdrawer';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/features/shadcn/components/ui/tooltip';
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
export function VariantCardRow({ variant, storeId, productId, subdomain, isLastVariant, canDelete = true }: VariantCardRowProps) {
  const t = useTranslations();
  const router = useRouter();
  const isMobile = useIsMobile();

  const inventoryStatus = getInventoryStatus(variant.totalStock);
  const isSimple = isSimpleProductVariant(isLastVariant, variant.attributeValues);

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

  const deleteDescription = isSimple
    ? t(VARIANT_DETAIL_MESSAGES.DELETE_PRODUCT_DESCRIPTION)
    : isLastVariant
      ? t(VARIANT_DETAIL_MESSAGES.LAST_VARIANT_DESCRIPTION)
      : t(VARIANT_DETAIL_MESSAGES.DELETE_CONFIRM_DESCRIPTION);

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
          description={
            variant.barcode
              ? `${t(PRODUCT_CARD_ROW_MESSAGES.BARCODE_LABEL)}: ${variant.barcode}`
              : variant.sku
          }
          action={
            isMobile && (
              <Typography variant="large" className="font-bold">
                {formatCurrency(Number(variant.promotionalPrice ?? variant.price))}
              </Typography>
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

        {/* Column 2: SKU (desktop only) */}
        {!isMobile && (
          <BaseCardContent className="grow justify-center">
            <div className="group flex items-center gap-1">
              <span className="font-mono text-xs text-muted-foreground">{variant.sku}</span>
              <CopyButton
                value={variant.sku}
                size="icon-xs"
                variant="outline"
                className="opacity-0 transition-opacity group-hover:opacity-100"
              />
            </div>
          </BaseCardContent>
        )}

        {/* Column 3: Price (desktop only) */}
        {!isMobile && (
          <BaseCardContent className="grow justify-center">
            {variant.promotionalPrice ? (
              <div className="flex flex-col items-center">
                <span className="text-xs text-muted-foreground line-through">
                  {formatCurrency(Number(variant.price))}
                </span>
                <span className="text-sm font-semibold text-primary">
                  {formatCurrency(Number(variant.promotionalPrice))}
                </span>
              </div>
            ) : (
              <span className="text-sm font-semibold">{formatCurrency(Number(variant.price))}</span>
            )}
          </BaseCardContent>
        )}

        {/* Column 4: Stock (desktop only) */}
        {!isMobile && (
          <BaseCardContent className="grow justify-center">
            {inventoryStatus === 'OUT_OF_STOCK' ? (
              <Badge variant="destructive" size="sm">
                {t(INVENTORY_STATUS_MESSAGES.OUT_OF_STOCK)}
              </Badge>
            ) : inventoryStatus === 'LOW_STOCK' ? (
              <Badge variant="outline" size="sm">
                {t(INVENTORY_STATUS_MESSAGES.LOW_STOCK)} ({variant.totalStock})
              </Badge>
            ) : (
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span className="cursor-default text-sm text-foreground underline decoration-dotted">
                      {variant.totalStock} uds.
                    </span>
                  </TooltipTrigger>
                  {variant.inventory.length > 0 && (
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
                  )}
                </Tooltip>
              </TooltipProvider>
            )}
          </BaseCardContent>
        )}

        {/* Column 5: Actions */}
        <BaseCardFooter
          align={isMobile ? 'end' : 'center'}
          className="w-auto flex-none gap-2 max-md:pt-0"
        >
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

      <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>{deleteTitle}</DialogTitle>
            <DialogDescription>{deleteDescription}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <CancelButton
              size="sm"
              onClick={() => setIsDeleteOpen(false)}
              disabled={isPendingDelete || isOptimisticallyDeleting}
              label={deleteCancel}
            />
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
