'use client';

import { ArrowRightLeft, Barcode, ExternalLink, Hash, MoreHorizontal, Package, Pencil, Trash2, Warehouse } from 'lucide-react';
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
import { Item } from '@/features/global/components/item/item';
import { Text } from '@/features/global/components/typography/text/text';
import { Title } from '@/features/global/components/typography/title/title';
import { useIsMobile } from '@/features/global/hooks/use-mobile';
import { formatCurrency } from '@/features/global/utils/format-currency';
import { deleteProductAction } from '@/features/products/actions/delete-product.action';
import { deleteVariantAction } from '@/features/products/actions/delete-variant.action';
import { TransferInventoryDialog } from '@/features/products/components/inventory/transfer-inventory-dialog';
import { EditVariantDialog } from '@/features/products/components/variant-form/edit-variant-dialog';
import { INVENTORY_STATUS_MESSAGES, PRODUCT_CARD_ROW_MESSAGES, PRODUCT_SUCCESS_MESSAGES, VARIANT_DETAIL_MESSAGES } from '@/features/products/constants';
import type { VariantAdminDetailContentProps } from '@/features/products/types/components';
import { getInventoryStatus } from '@/features/products/utils';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from '@/features/shadcn/components/ui/drawer';
import { Link } from '@/i18n/navigation';

/**
 * VariantAdminDetailContent
 *
 * Admin view for a product variant — shows pricing, stock, branch breakdown.
 * Mirrors the ProductAdminDetailInfo BaseCard pattern: header → content → footer.
 *
 * Button behavior based on product state:
 * - Multiple variants → "Delete variant" → permanent delete dialog
 * - Last variant with attributes → "Delete variant" → convert-to-simple dialog
 * - Last variant without attributes (simple product) → "Delete product" → delete product dialog
 */
export function VariantAdminDetailContent({ variant, productId, subdomain }: VariantAdminDetailContentProps) {
  const t = useTranslations();
  const router = useRouter();
  const isMobile = useIsMobile();

  // State for delete variant / convert-to-simple dialog
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // State for delete product dialog (simple product case)
  const [isDeleteProductOpen, setIsDeleteProductOpen] = useState(false);
  const [isPendingDelete, startDeleteTransition] = useTransition();
  const [isOptimisticallyDeleting, setOptimisticDeleting] = useOptimistic(false);

  const variantLabel =
    variant.attributeValues.length > 0
      ? variant.attributeValues.map((av) => `${av.attribute.name}: ${av.value}`).join(' / ')
      : variant.sku;

  const inventoryStatus = getInventoryStatus(variant.totalStock);
  const productHref = `/stores/${subdomain}/products/${productId}`;
  const productsHref = `/stores/${subdomain}/products`;

  // A simple product is identified by having no attribute values on its single variant
  const isSimpleProductVariant = variant.isLastVariant && variant.attributeValues.length === 0;

  const statusBadgeVariant =
    inventoryStatus === 'OUT_OF_STOCK' ? 'destructive' as const
      : inventoryStatus === 'LOW_STOCK' ? 'secondary' as const
        : 'default' as const;


  const deleteLabel = isSimpleProductVariant
    ? t(VARIANT_DETAIL_MESSAGES.DELETE_PRODUCT_BUTTON)
    : t(VARIANT_DETAIL_MESSAGES.DELETE_BUTTON);

  function openDeleteDialog() {
    if (isSimpleProductVariant) setIsDeleteProductOpen(true);
    else setIsDeleteOpen(true);
  }

  async function handleDelete() {
    setIsDeleting(true);
    const result = await deleteVariantAction(variant.id, subdomain);
    if (result.hasError) {
      toast.error(t(result.message));
      setIsDeleting(false);
      return;
    }
    setIsDeleteOpen(false);
    if (result.payload?.convertedToSimple) {
      toast.success(t(PRODUCT_SUCCESS_MESSAGES.CONVERTED_TO_SIMPLE));
    }
    router.push(productHref);
  }

  function handleDeleteProduct() {
    startDeleteTransition(async () => {
      setOptimisticDeleting(true);
      const result = await deleteProductAction(variant.product.id, variant.product.storeId);
      if (result.hasError) {
        toast.error(t(result.message));
        return;
      }
      setIsDeleteProductOpen(false);
      router.push(productsHref);
    });
  }

  return (
    <BaseCard grainy rounded="md" size={isMobile ? 'sm' : 'lg'} padding="none">
      <BaseCardHeader
        title={<Title>{variantLabel}</Title>}
        action={
          variant.promotionalPrice !== null ? (
            <div className="flex flex-col items-end gap-0.5">
              <Title size="md" className="text-muted-foreground line-through">
                {formatCurrency(variant.price)}
              </Title>
              <span className="text-lg font-bold font-mono tabular-nums leading-none text-primary">
                {formatCurrency(variant.promotionalPrice)}
              </span>
            </div>
          ) : (
            <Title size='md' className='text-primary'>
              {formatCurrency(variant.price)}
            </Title>
          )
        }
      />

      <BaseCardContent className="py-0 flex flex-col gap-4 grow">
        {/* Identifiers */}
        <div className="@container">
        <div className="grid grid-cols-1 @md:grid-cols-2 gap-2">
          <Item
            layout="horizontal"
            hover="primary"
            size="sm"
            padding="sm"
            rounded="md"
            variant="outline"
            icon={<Hash className="h-4 w-4" />}
            iconVariant="primary"
            label="SKU"
            suffix={<Text size="xs" className="font-semibold font-mono">{variant.sku}</Text>}
          />
          <Item
            layout="horizontal"
            hover="primary"
            size="sm"
            padding="sm"
            rounded="md"
            variant="outline"
            icon={<Barcode className="h-4 w-4" />}
            iconVariant="primary"
            label={t(PRODUCT_CARD_ROW_MESSAGES.BARCODE_LABEL)}
            suffix={
              <Text size="xs" className="font-semibold font-mono">
                {variant.barcode ?? '—'}
              </Text>
            }
          />
          <Item
            layout="horizontal"
            hover="primary"
            size="sm"
            padding="sm"
            rounded="md"
            variant="destructive"
            icon={<Package className="h-4 w-4" />}
            iconVariant="destructive"
            label={t(VARIANT_DETAIL_MESSAGES.TOTAL_UNITS_LABEL)}
            suffix={
              <Badge variant={statusBadgeVariant} size="sm" pulse={inventoryStatus !== 'IN_STOCK'}>
                {variant.totalStock}
              </Badge>
            }
          />
          <Item
            layout="horizontal"
            hover="primary"
            size="sm"
            padding="sm"
            rounded="md"
            variant="outline"
            icon={<Warehouse className="h-4 w-4" />}
            iconVariant="primary"
            label={t(VARIANT_DETAIL_MESSAGES.STOCK_BY_BRANCH_TITLE)}
            suffix={
              <Text size="xs" className="font-semibold font-mono">
                {variant.inventory.filter((i) => i.quantity > 0).length}
                {' '}({t(PRODUCT_CARD_ROW_MESSAGES.UNITS_ABBR, { count: variant.totalStock })})
              </Text>
            }
          />
        </div>
        </div>

        {/* Parent product */}
        <Link href={productHref}>
          <Item
            layout="horizontal"
            hover="primary"
            size="sm"
            padding="sm"
            rounded="md"
            variant="outline"
            icon={<Package className="h-4 w-4" />}
            iconVariant="primary"
            label={t(VARIANT_DETAIL_MESSAGES.PARENT_PRODUCT_TITLE)}
            suffix={
              <div className="flex items-center gap-1.5">
                <Text size="xs" className="font-semibold">{variant.product.name}</Text>
                <ExternalLink className="h-3 w-3 text-muted-foreground" />
              </div>
            }
          />
        </Link>

        {/* Per-branch breakdown */}
        {variant.inventory.length > 0 && (
          <div className="flex flex-col gap-2">
            <Text size="xs" as="h2" className="font-semibold text-foreground">
              {t(VARIANT_DETAIL_MESSAGES.STOCK_BY_BRANCH_TITLE)}
            </Text>
            <div className="flex flex-col gap-2">
              {variant.inventory.map((inv) => {
                const branchStatus = getInventoryStatus(inv.quantity);
                return (
                  <BaseCard key={inv.branchId} variant="default" size="sm" layout="row" rounded="md">
                    <BaseCardHeader
                      title={
                        <span className="flex items-center gap-2">
                          <Link
                            href={`/stores/${subdomain}/operations/branches/${inv.branchId}`}
                            className="hover:underline"
                          >
                            {inv.branchName}
                          </Link>
                          {inv.isMain && (
                            <Badge variant="secondary" size="sm">{t(VARIANT_DETAIL_MESSAGES.MAIN_BRANCH_BADGE)}</Badge>
                          )}
                        </span>
                      }
                      description={t(VARIANT_DETAIL_MESSAGES.LOW_STOCK_THRESHOLD, { threshold: inv.lowStockThreshold })}
                    />
                    <BaseCardFooter className="flex items-center gap-2">
                      <span className="text-base font-bold tabular-nums leading-none">
                        {t(PRODUCT_CARD_ROW_MESSAGES.UNITS_ABBR, { count: inv.quantity })}
                      </span>
                      {branchStatus === 'OUT_OF_STOCK' && (
                        <Badge variant="destructive" size="sm">{t(INVENTORY_STATUS_MESSAGES.OUT_OF_STOCK)}</Badge>
                      )}
                      {branchStatus === 'LOW_STOCK' && (
                        <Badge variant="secondary" size="sm">{t(INVENTORY_STATUS_MESSAGES.LOW_STOCK)}</Badge>
                      )}
                      {variant.inventory.length > 1 && (
                        <TransferInventoryDialog
                          variantId={variant.id}
                          storeId={variant.product.storeId}
                          defaultSourceBranchId={inv.branchId}
                          onTransferComplete={() => router.refresh()}
                          trigger={
                            <Button
                              size="icon"
                              variant="ghost"
                              aria-label={t(VARIANT_DETAIL_MESSAGES.TRANSFER_BUTTON)}
                              className="opacity-30 transition-opacity hover:opacity-100"
                            >
                              <ArrowRightLeft className="h-4 w-4" />
                            </Button>
                          }
                        />
                      )}
                    </BaseCardFooter>
                  </BaseCard>
                );
              })}
            </div>
          </div>
        )}
      </BaseCardContent>

      <BaseCardFooter align="end">
        {/* Desktop: inline buttons */}
        <div className="hidden xl:flex gap-2">
          <TransferInventoryDialog
            variantId={variant.id}
            storeId={variant.product.storeId}
            onTransferComplete={() => router.refresh()}
            trigger={
              <Button variant="outline" size="default" startIcon={<ArrowRightLeft className="h-3.5 w-3.5" />}>
                {t(VARIANT_DETAIL_MESSAGES.TRANSFER_BUTTON)}
              </Button>
            }
          />
          <EditVariantDialog
            variantId={variant.id}
            storeId={variant.product.storeId}
            productId={productId}
            trigger={
              <Button variant="outline" size="default" startIcon={<Pencil className="h-3.5 w-3.5" />}>
                {t(VARIANT_DETAIL_MESSAGES.EDIT_BUTTON)}
              </Button>
            }
          />
          <Button
            variant="destructive"
            size="default"
            startIcon={<Trash2 className="h-3.5 w-3.5" />}
            onClick={openDeleteDialog}
          >
            {deleteLabel}
          </Button>
        </div>

        {/* Mobile: three-dot → drawer */}
        <div className="xl:hidden">
          <Drawer>
            <DrawerTrigger asChild>
              <Button variant="outline" size="icon">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DrawerTrigger>
            <DrawerContent>
              <DrawerHeader>
                <DrawerTitle>{variantLabel}</DrawerTitle>
              </DrawerHeader>
              <div className="flex flex-col gap-2 p-4">
                <TransferInventoryDialog
                  variantId={variant.id}
                  storeId={variant.product.storeId}
                  onTransferComplete={() => router.refresh()}
                  trigger={
                    <Button variant="outline" className="w-full justify-start">
                      <ArrowRightLeft className="h-4 w-4" />
                      {t(VARIANT_DETAIL_MESSAGES.TRANSFER_BUTTON)}
                    </Button>
                  }
                />
                <EditVariantDialog
                  variantId={variant.id}
                  storeId={variant.product.storeId}
                  productId={productId}
                  trigger={
                    <Button variant="outline" className="w-full justify-start">
                      <Pencil className="h-4 w-4" />
                      {t(VARIANT_DETAIL_MESSAGES.EDIT_BUTTON)}
                    </Button>
                  }
                />
                <DrawerClose asChild>
                  <Button
                    variant="destructive"
                    className="w-full justify-start"
                    onClick={openDeleteDialog}
                  >
                    <Trash2 className="h-4 w-4" />
                    {deleteLabel}
                  </Button>
                </DrawerClose>
              </div>
            </DrawerContent>
          </Drawer>
        </div>
      </BaseCardFooter>

      {/* Delete variant / convert-to-simple confirmation dialog */}
      <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>
              {variant.isLastVariant
                ? t(VARIANT_DETAIL_MESSAGES.LAST_VARIANT_TITLE)
                : t(VARIANT_DETAIL_MESSAGES.DELETE_CONFIRM_TITLE)}
            </DialogTitle>
            <DialogDescription>
              {variant.isLastVariant
                ? t(VARIANT_DETAIL_MESSAGES.LAST_VARIANT_DESCRIPTION)
                : t(VARIANT_DETAIL_MESSAGES.DELETE_CONFIRM_DESCRIPTION)}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setIsDeleteOpen(false)} disabled={isDeleting}>
              {t(VARIANT_DETAIL_MESSAGES.DELETE_CANCEL)}
            </Button>
            <Button
              variant={variant.isLastVariant ? 'default' : 'destructive'}
              size="sm"
              onClick={handleDelete}
              isLoading={isDeleting}
            >
              {variant.isLastVariant
                ? t(VARIANT_DETAIL_MESSAGES.CONVERT_TO_SIMPLE_ACTION)
                : t(VARIANT_DETAIL_MESSAGES.DELETE_CONFIRM_ACTION)}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete product confirmation dialog (simple product case) */}
      <Dialog open={isDeleteProductOpen} onOpenChange={setIsDeleteProductOpen}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>{t(VARIANT_DETAIL_MESSAGES.DELETE_PRODUCT_TITLE)}</DialogTitle>
            <DialogDescription>{t(VARIANT_DETAIL_MESSAGES.DELETE_PRODUCT_DESCRIPTION)}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsDeleteProductOpen(false)}
              disabled={isPendingDelete || isOptimisticallyDeleting}
            >
              {t(VARIANT_DETAIL_MESSAGES.DELETE_CANCEL)}
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleDeleteProduct}
              isLoading={isPendingDelete || isOptimisticallyDeleting}
            >
              {t(VARIANT_DETAIL_MESSAGES.DELETE_CONFIRM_ACTION)}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </BaseCard>
  );
}
