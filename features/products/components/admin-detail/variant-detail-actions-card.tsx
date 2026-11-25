"use client";

import { ArrowLeftRight, ExternalLink, Pencil, PackagePlus, SlidersHorizontal, Trash2, Zap } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useOptimistic, useState, useTransition } from "react";
import { toast } from "sonner";

import {
  BaseCard,
  BaseCardContent,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import { Button } from "@/features/global/components/button/button";
import { ConfirmDialog } from "@/features/global/components/dialog/confirm-dialog";
import { PopoverDrawer } from "@/features/global/components/popover-drawer/popover-drawer";
import { CreateBatchDialog } from "@/features/product-expiry/components/create-batch-dialog";
import { deleteProductAction } from "@/features/products/actions/delete-product.action";
import { deleteVariantAction } from "@/features/products/actions/delete-variant.action";
import { StockAdjustForm } from "@/features/products/components/admin-detail/stock-adjust-form";
import { EditProductForm } from "@/features/products/components/edit-form";
import { TransferStockDialog } from "@/features/products/components/inventory/transfer-stock-dialog";
import { EditVariantDialog } from "@/features/products/components/variant-form/edit-variant-dialog";
import {
  PRODUCT_SUCCESS_MESSAGES,
  VARIANT_DETAIL_MESSAGES,
} from "@/features/products/constants";
import { useDeleteSaleEventNotice, withSaleEventNotice } from "@/features/products/hooks/use-delete-sale-event-notice";
import type { VariantDetailActionsCardProps } from "@/features/products/types/components";
import { isSimpleProductVariant } from "@/features/products/utils";

export function VariantDetailActionsCard({
  variant,
  subdomain,
  canDelete = true,
  canEdit = true,
  canManageStock = true,
}: VariantDetailActionsCardProps) {
  const t = useTranslations();
  const router = useRouter();

  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isAddBatchOpen, setIsAddBatchOpen] = useState(false);

  const [isDeleteProductOpen, setIsDeleteProductOpen] = useState(false);
  const [isPendingDelete, startDeleteTransition] = useTransition();
  const [isOptimisticallyDeleting, setOptimisticDeleting] = useOptimistic(false);

  const { product } = variant;
  const productHref = `/stores/${subdomain}/products/${product.id}`;
  const productsHref = `/stores/${subdomain}/products`;

  const isSimple = isSimpleProductVariant(variant.isLastVariant, variant.attributeValues);
  const variantLabel = variant.attributeValues.length > 0
    ? `${product.name} — ${variant.attributeValues.map((av) => av.value).join(" / ")}`
    : product.name;
  const deleteLabel = isSimple
    ? t(VARIANT_DETAIL_MESSAGES.DELETE_PRODUCT_BUTTON)
    : t(VARIANT_DETAIL_MESSAGES.DELETE_BUTTON);

  // Converting the last variant to simple deletes nothing, so no campaign notice
  const variantSaleEventNotice = useDeleteSaleEventNotice({
    storeId: product.storeId,
    target: variant.isLastVariant ? null : { variantId: variant.id },
    open: isDeleteOpen,
  });
  const productSaleEventNotice = useDeleteSaleEventNotice({
    storeId: product.storeId,
    target: { productId: product.id },
    open: isDeleteProductOpen,
  });

  function openDeleteDialog() {
    if (isSimple) setIsDeleteProductOpen(true);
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
      const result = await deleteProductAction(product.id, product.storeId);
      if (result.hasError) {
        toast.error(t(result.message));
        return;
      }
      setIsDeleteProductOpen(false);
      router.push(productsHref);
    });
  }

  return (
    <BaseCard rounded="md" size="sm" padding="none" grainy divided className="group">
      <BaseCardHeader
        icon={
          <span className="opacity-70 transition-opacity group-hover:opacity-100">
            <Zap className="size-4" />
          </span>
        }
        title={
          <span className="opacity-70 transition-opacity group-hover:opacity-100">
            {t(VARIANT_DETAIL_MESSAGES.ACTIONS_TITLE)}
          </span>
        }
      />
      <BaseCardContent className="flex flex-col gap-2">
        {/* An archived variant can't be edited or deleted again (its SKU was freed) */}
        {canEdit && !variant.isArchived && (
          <EditVariantDialog
            variantId={variant.id}
            storeId={product.storeId}
            productId={product.id}
            trigger={
              <Button variant="outline" size="sm" className="justify-start w-full" startIcon={<Pencil className="size-3.5" />}>
                {t(VARIANT_DETAIL_MESSAGES.EDIT_BUTTON)}
              </Button>
            }
          />
        )}
        {/* An unlimited variant has no stock to move; an archived one keeps it at 0 */}
        {canManageStock && variant.isStockTracked && !variant.isArchived && (
          <TransferStockDialog
            context={{ type: "variant", variantId: variant.id, variantLabel: variant.sku }}
            storeId={product.storeId}
            trigger={
              <Button variant="outline" size="sm" className="justify-start w-full" startIcon={<ArrowLeftRight className="size-3.5" />}>
                {t(VARIANT_DETAIL_MESSAGES.TRANSFER_BUTTON)}
              </Button>
            }
          />
        )}
        {/* Lotes-tracked stock moves through "Cargar lote", never a direct adjustment */}
        {canManageStock && !product.tracksExpiry && variant.isStockTracked && !variant.isArchived && (
          <PopoverDrawer
            title={t("products.stockAdjust.title")}
            description={t("products.stockAdjust.description")}
            trigger={
              <Button variant="outline" size="sm" className="justify-start w-full" startIcon={<SlidersHorizontal className="size-3.5" />}>
                {t("products.stockAdjust.edit")}
              </Button>
            }
          >
            {(close) => (
              <StockAdjustForm
                variant={variant}
                storeId={product.storeId}
                onAdjusted={() => router.refresh()}
                onDone={close}
              />
            )}
          </PopoverDrawer>
        )}
        {canManageStock && product.tracksExpiry && (
          <Button
            variant="outline"
            size="sm"
            className="justify-start w-full"
            startIcon={<PackagePlus className="size-3.5" />}
            onClick={() => setIsAddBatchOpen(true)}
          >
            {t(VARIANT_DETAIL_MESSAGES.ADD_BATCH_BUTTON)}
          </Button>
        )}
        <Button variant="outline" size="sm" className="justify-start" startIcon={<ExternalLink className="size-3.5" />} asChild>
          <Link href={productHref}>{t(VARIANT_DETAIL_MESSAGES.VIEW_PRODUCT_BUTTON)}</Link>
        </Button>
        {canEdit && (
          <EditProductForm
            productId={product.id}
            storeId={product.storeId}
            subdomain={subdomain}
            canManageStock={canManageStock}
            trigger={
              <Button variant="outline" size="sm" className="justify-start w-full" startIcon={<Pencil className="size-3.5" />}>
                {t(VARIANT_DETAIL_MESSAGES.EDIT_PRODUCT_BUTTON)}
              </Button>
            }
          />
        )}
        {canDelete && !variant.isArchived && (
          <Button
            variant="destructive"
            size="sm"
            className="justify-start"
            startIcon={<Trash2 className="size-3.5" />}
            onClick={openDeleteDialog}
          >
            {deleteLabel}
          </Button>
        )}
      </BaseCardContent>

      {/* Eliminar variante / convertir a producto simple */}
      <ConfirmDialog
        open={isDeleteOpen}
        onOpenChange={setIsDeleteOpen}
        title={
          variant.isLastVariant
            ? t(VARIANT_DETAIL_MESSAGES.LAST_VARIANT_TITLE)
            : t(VARIANT_DETAIL_MESSAGES.DELETE_CONFIRM_TITLE)
        }
        description={withSaleEventNotice(
          variant.isLastVariant
            ? t(VARIANT_DETAIL_MESSAGES.LAST_VARIANT_DESCRIPTION)
            : t(VARIANT_DETAIL_MESSAGES.DELETE_CONFIRM_DESCRIPTION),
          variantSaleEventNotice,
        )}
        cancelLabel={t(VARIANT_DETAIL_MESSAGES.DELETE_CANCEL)}
        confirmLabel={
          variant.isLastVariant
            ? t(VARIANT_DETAIL_MESSAGES.CONVERT_TO_SIMPLE_ACTION)
            : t(VARIANT_DETAIL_MESSAGES.DELETE_CONFIRM_ACTION)
        }
        variant={variant.isLastVariant ? "default" : "destructive"}
        isPending={isDeleting}
        onConfirm={handleDelete}
      />

      {/* Eliminar producto (caso producto simple) */}
      <ConfirmDialog
        open={isDeleteProductOpen}
        onOpenChange={setIsDeleteProductOpen}
        title={t(VARIANT_DETAIL_MESSAGES.DELETE_PRODUCT_TITLE)}
        description={withSaleEventNotice(t(VARIANT_DETAIL_MESSAGES.DELETE_PRODUCT_DESCRIPTION), productSaleEventNotice)}
        cancelLabel={t(VARIANT_DETAIL_MESSAGES.DELETE_CANCEL)}
        confirmLabel={t(VARIANT_DETAIL_MESSAGES.DELETE_CONFIRM_ACTION)} confirmAction="delete"
        variant="destructive"
        isPending={isPendingDelete || isOptimisticallyDeleting}
        onConfirm={handleDeleteProduct}
      />

      {canManageStock && product.tracksExpiry && (
        <CreateBatchDialog
          storeId={product.storeId}
          subdomain={subdomain}
          productId={product.id}
          variantId={variant.id}
          open={isAddBatchOpen}
          onOpenChange={setIsAddBatchOpen}
        />
      )}
    </BaseCard>
  );
}
