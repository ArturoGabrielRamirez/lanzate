"use client";

import {
  ArrowRightLeft,
  ExternalLink,
  Layers,
  MoreHorizontal,
  Pencil,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useOptimistic, useState, useTransition } from "react";
import { toast } from "sonner";

import { Badge } from "@/features/global/components/badge/badge";
import {
  BaseCard,
  BaseCardContent,
  BaseCardFooter,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import { Button } from "@/features/global/components/button/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/features/global/components/dialog/dialog";
import { Item } from "@/features/global/components/item/item";
import { Text } from "@/features/global/components/typography/text/text";
import { Title } from "@/features/global/components/typography/title/title";
import { useIsMobile } from "@/features/global/hooks/use-mobile";
import { formatCurrency } from "@/features/global/utils/format-currency";
import { deleteProductAction } from "@/features/products/actions/delete-product.action";
import { deleteVariantAction } from "@/features/products/actions/delete-variant.action";
import { TransferInventoryDialog } from "@/features/products/components/inventory/transfer-inventory-dialog";
import { EditVariantDialog } from "@/features/products/components/variant-form/edit-variant-dialog";
import {
  PRODUCT_SUCCESS_MESSAGES,
  VARIANT_DETAIL_MESSAGES,
} from "@/features/products/constants";
import type { VariantIdentityCardProps } from "@/features/products/types/components";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/features/shadcn/components/ui/drawer";
import { Link } from "@/i18n/navigation";

/**
 * VariantIdentityCard
 *
 * Hero card for the variant detail page. Layout mirrors the reference design:
 *   Header  — SKU (mono title) + "Variante de [product] ↗" + units count (right)
 *   Content — status/attribute badge row + pricing sub-card with label + big price
 *   Footer  — Transfer | Edit | [spacer] | Delete  (desktop inline / mobile drawer)
 *
 * Also owns all delete confirmation dialogs (delete variant, convert-to-simple,
 * delete product).
 */
export function VariantIdentityCard({
  variant,
  productId,
  subdomain,
}: VariantIdentityCardProps) {
  const t = useTranslations();
  const router = useRouter();
  const isMobile = useIsMobile();

  // Delete variant / convert-to-simple dialog
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Delete product dialog (simple-product case)
  const [isDeleteProductOpen, setIsDeleteProductOpen] = useState(false);
  const [isPendingDelete, startDeleteTransition] = useTransition();
  const [isOptimisticallyDeleting, setOptimisticDeleting] =
    useOptimistic(false);

  const productHref = `/stores/${subdomain}/products/${productId}`;
  const productsHref = `/stores/${subdomain}/products`;

  const isSimpleProductVariant =
    variant.isLastVariant && variant.attributeValues.length === 0;
  const deleteLabel = isSimpleProductVariant
    ? t(VARIANT_DETAIL_MESSAGES.DELETE_PRODUCT_BUTTON)
    : t(VARIANT_DETAIL_MESSAGES.DELETE_BUTTON);

  const pricingLabel =
    variant.promotionalPrice !== null ? "PRECIO PROMO" : "PRECIO DE VENTA";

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
      const result = await deleteProductAction(
        variant.product.id,
        variant.product.storeId,
      );
      if (result.hasError) {
        toast.error(t(result.message));
        return;
      }
      setIsDeleteProductOpen(false);
      router.push(productsHref);
    });
  }

  return (
    <BaseCard
      grainy
      divided
      rounded="md"
      size="sm"
      padding="none"
    >
      {/* ── Header: SKU + "Variante de X" + units ─────────────────────── */}
      <BaseCardHeader
        icon={<Layers className="size-4" />}
        title={variant.sku}
        action={
          <Link
            href={productHref}
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            Variante de
            <span className="font-medium text-foreground">
              {variant.product.name}
            </span>
            <ExternalLink className="h-3 w-3 shrink-0" />
          </Link>
        }
      />

      {/* ── Content ──────────────────────────────────────────────────────── */}
      <BaseCardContent className="flex flex-col gap-4 grow">
        {/* Attribute pills — only rendered when the variant has attributes */}
        {variant.attributeValues.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {variant.attributeValues.map((av) => (
              <Badge
                key={`${av.attribute.name}:${av.value}`}
                variant="outline"
                size="sm"
              >
                {av.attribute.name} · {av.value}
              </Badge>
            ))}
          </div>
        )}

        {/* Pricing */}
        <Item variant="ghost" layout="horizontal" padding="none" rounded="md">
          <div className="flex flex-col flex-1 min-w-0">
            <Text size="2xs">{pricingLabel}</Text>
            <Text size="xs">
              ARS{variant.storeTaxRate > 0 ? " · IVA incluido" : " · sin IVA"}
            </Text>
          </div>
          <div className="flex flex-col items-end shrink-0">
            {variant.promotionalPrice !== null ? (
              <>
                <Text className="line-through">
                  {formatCurrency(variant.price)}
                </Text>
                <Title>{formatCurrency(variant.promotionalPrice)}</Title>
              </>
            ) : (
              <Title className="text-primary">
                {formatCurrency(variant.price)}
              </Title>
            )}
          </div>
          {/* <EditVariantDialog
            variantId={variant.id}
            storeId={variant.product.storeId}
            productId={productId}
            trigger={
              <Button variant="ghost" size="sm" startIcon={<Pencil />}>
                Editar precio
              </Button>
            }
          /> */}
        </Item>
      </BaseCardContent>

      {/* ── Footer: Transfer | Edit | spacer | Delete ────────────────────── */}
      <BaseCardFooter align="end">
        {/* Desktop: inline */}
        <div className="hidden xl:flex gap-2 w-full">
          <TransferInventoryDialog
            variantId={variant.id}
            storeId={variant.product.storeId}
            onTransferComplete={() => router.refresh()}
            trigger={
              <Button
                variant="default"
                size="default"
                startIcon={<ArrowRightLeft />}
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
              <Button variant="outline" size="default" startIcon={<Pencil />}>
                {t(VARIANT_DETAIL_MESSAGES.EDIT_BUTTON)}
              </Button>
            }
          />
          <div className="flex-1" />
          <Button
            variant="destructive"
            size="default"
            startIcon={<Trash2 />}
            onClick={openDeleteDialog}
            className="border border-destructive"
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
                <DrawerTitle>{variant.sku}</DrawerTitle>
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

      {/* ── Delete variant / convert-to-simple dialog ────────────────────── */}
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
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsDeleteOpen(false)}
              disabled={isDeleting}
            >
              {t(VARIANT_DETAIL_MESSAGES.DELETE_CANCEL)}
            </Button>
            <Button
              variant={variant.isLastVariant ? "default" : "destructive"}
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

      {/* ── Delete product dialog (simple product case) ──────────────────── */}
      <Dialog open={isDeleteProductOpen} onOpenChange={setIsDeleteProductOpen}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>
              {t(VARIANT_DETAIL_MESSAGES.DELETE_PRODUCT_TITLE)}
            </DialogTitle>
            <DialogDescription>
              {t(VARIANT_DETAIL_MESSAGES.DELETE_PRODUCT_DESCRIPTION)}
            </DialogDescription>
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
