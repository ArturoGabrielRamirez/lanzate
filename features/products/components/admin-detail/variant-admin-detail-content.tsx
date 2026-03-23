'use client';

import { ArrowRightLeft, ExternalLink, Pencil, Trash2 } from 'lucide-react';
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
import { Text } from '@/features/global/components/typography/text/text';
import { formatCurrency } from '@/features/global/utils/format-currency';
import { deleteProductAction } from '@/features/products/actions/delete-product.action';
import { deleteVariantAction } from '@/features/products/actions/delete-variant.action';
import { TransferInventoryDialog } from '@/features/products/components/inventory/transfer-inventory-dialog';
import { EditVariantDialog } from '@/features/products/components/variant-form/edit-variant-dialog';
import { INVENTORY_STATUS_MESSAGES, PRODUCT_CARD_ROW_MESSAGES, PRODUCT_SUCCESS_MESSAGES, VARIANT_DETAIL_MESSAGES } from '@/features/products/constants';
import type { PricingRowProps, VariantAdminDetailContentProps } from '@/features/products/types/components';
import { getInventoryStatus } from '@/features/products/utils';

function PricingRow({ label, value, muted }: PricingRowProps) {
  return (
    <div className="flex items-center justify-between">
      <Text size="xs" className={muted ? 'text-muted-foreground' : 'text-foreground'}>
        {label}
      </Text>
      <Text size="xs" weight="semibold" as="span" className={`font-mono tabular-nums ${muted ? 'text-muted-foreground' : 'text-foreground'}`}>
        {value}
      </Text>
    </div>
  );
}

/**
 * VariantAdminDetailContent
 *
 * Admin view for a product variant — shows pricing, stock, branch breakdown, and parent product.
 *
 * Button behavior based on product state:
 * - Multiple variants → "Delete variant" → permanent delete dialog
 * - Last variant with attributes → "Delete variant" → convert-to-simple dialog
 * - Last variant without attributes (simple product) → "Delete product" → delete product dialog
 */
export function VariantAdminDetailContent({ variant, productId, subdomain }: VariantAdminDetailContentProps) {
  const t = useTranslations();
  const router = useRouter();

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

  const hasPricingDetails = variant.promotionalPrice !== null || variant.cost !== null;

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
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          {variant.attributeValues.length > 0 && (
            <Text size="sm" weight="semibold" className="text-foreground">
              {variantLabel}
            </Text>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <Text size="xs" as="span" className="font-mono text-muted-foreground">
              SKU: {variant.sku}
            </Text>
            {variant.barcode && (
              <Text size="xs" as="span" className="font-mono text-muted-foreground">
                {t(PRODUCT_CARD_ROW_MESSAGES.BARCODE_LABEL)}: {variant.barcode}
              </Text>
            )}
          </div>
        </div>
        <div className="hidden md:flex items-center gap-2 shrink-0">
          <TransferInventoryDialog
            variantId={variant.id}
            storeId={variant.product.storeId}
            onTransferComplete={() => router.refresh()}
            trigger={
              <Button
                variant="outline"
                size="sm"
                startIcon={<ArrowRightLeft className="h-3.5 w-3.5" />}
              >
                {t(VARIANT_DETAIL_MESSAGES.TRANSFER_BUTTON)}
              </Button>
            }
          />
          <EditVariantDialog
            variantId={variant.id}
            storeId={variant.product.storeId}
            productId={productId}
            trigger={
              <Button
                variant="outline"
                size="sm"
                startIcon={<Pencil className="h-3.5 w-3.5" />}
              >
                {t(VARIANT_DETAIL_MESSAGES.EDIT_BUTTON)}
              </Button>
            }
          />
          <Button
            variant="destructive"
            size="sm"
            startIcon={<Trash2 className="h-3.5 w-3.5" />}
            onClick={() => isSimpleProductVariant ? setIsDeleteProductOpen(true) : setIsDeleteOpen(true)}
          >
            {isSimpleProductVariant
              ? t(VARIANT_DETAIL_MESSAGES.DELETE_PRODUCT_BUTTON)
              : t(VARIANT_DETAIL_MESSAGES.DELETE_BUTTON)}
          </Button>
        </div>
      </div>

      {/* Price + Stock summary */}
      <div className="grid grid-cols-2 gap-3">
        {/* Stock card */}
        <div className="flex flex-col gap-1.5 rounded-lg border p-3">
          <Text size="2xs" className="uppercase tracking-wider text-muted-foreground">
            {t(VARIANT_DETAIL_MESSAGES.TOTAL_UNITS_LABEL)}
          </Text>
          <span className="text-2xl font-bold tabular-nums leading-none">
            {variant.totalStock}
          </span>
          <Badge variant={statusBadgeVariant} size="sm" className="w-fit" pulse={inventoryStatus !== 'IN_STOCK'}>
            {t(INVENTORY_STATUS_MESSAGES[inventoryStatus])}
          </Badge>
        </div>

        {/* Price card */}
        <div className="flex flex-col gap-1.5 rounded-lg border p-3">
          <Text size="2xs" className="uppercase tracking-wider text-muted-foreground">
            {t(VARIANT_DETAIL_MESSAGES.PRICE_LABEL)}
          </Text>
          {variant.promotionalPrice !== null ? (
            <>
              <Text size="xs" className="text-muted-foreground line-through font-mono tabular-nums leading-none">
                {formatCurrency(variant.price)}
              </Text>
              <span className="text-2xl font-bold font-mono tabular-nums leading-none text-primary">
                {formatCurrency(variant.promotionalPrice)}
              </span>
            </>
          ) : (
            <span className="text-2xl font-bold font-mono tabular-nums leading-none">
              {formatCurrency(variant.price)}
            </span>
          )}
        </div>
      </div>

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

      {/* Pricing details (only if promo price or cost available) */}
      {hasPricingDetails && (
        <BaseCard variant="default" size="sm">
          <BaseCardHeader title={t(VARIANT_DETAIL_MESSAGES.PRICING_TITLE)} />
          <BaseCardContent className="flex flex-col gap-2.5">
            <PricingRow
              label={t(VARIANT_DETAIL_MESSAGES.PRICE_LABEL)}
              value={formatCurrency(variant.price)}
            />
            {variant.promotionalPrice !== null && (
              <PricingRow
                label={t(VARIANT_DETAIL_MESSAGES.PROMOTIONAL_PRICE_LABEL)}
                value={formatCurrency(variant.promotionalPrice)}
              />
            )}
            {variant.cost !== null && (
              <PricingRow
                label={t(VARIANT_DETAIL_MESSAGES.COST_LABEL)}
                value={formatCurrency(variant.cost)}
                muted
              />
            )}
          </BaseCardContent>
        </BaseCard>
      )}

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
                <BaseCard key={inv.branchId} variant="default" size="sm" layout="row">
                  <BaseCardHeader
                    title={
                      <span className="flex items-center gap-2">
                        {inv.branchName}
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

      {/* Parent product reference */}
      <BaseCard variant="default" size="sm">
        <BaseCardHeader
          title={t(VARIANT_DETAIL_MESSAGES.PARENT_PRODUCT_TITLE)}
          description={variant.product.name}
        />
        <BaseCardContent className="flex items-center">
          <Button
            variant="outline"
            size="sm"
            startIcon={<ExternalLink className="h-3.5 w-3.5" />}
            onClick={() => router.push(productHref)}
          >
            {t(VARIANT_DETAIL_MESSAGES.VIEW_PRODUCT_BUTTON)}
          </Button>
        </BaseCardContent>
      </BaseCard>
    </div>
  );
}
