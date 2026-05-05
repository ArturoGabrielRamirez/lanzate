"use client";

import {
  Archive,
  CheckCircle2,
  Clock,
  File,
  Globe,
  Layers,
  MoreHorizontal,
  Package,
  Pencil,
  Percent,
  Tag,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useOptimistic, useState, useTransition } from "react";
import { toast } from "sonner";

import { Badge } from "@/features/global/components/badge/badge";
import { formatCurrency } from "@/features/global/utils/format-currency";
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
import { MetaItem } from "@/features/global/components/meta-item";
import { Title } from "@/features/global/components/typography/title/title";
import { Text } from "@/features/global/components/typography/text/text";
import { useIsMobile } from "@/features/global/hooks/use-mobile";
import { deleteProductAction } from "@/features/products/actions/delete-product.action";
import { deleteVariantAction } from "@/features/products/actions/delete-variant.action";
import { EditProductForm } from "@/features/products/components/edit-form";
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

export function VariantIdentityCard({
  variant,
  productId,
  subdomain,
}: VariantIdentityCardProps) {
  const t = useTranslations();
  const router = useRouter();
  const isMobile = useIsMobile();

  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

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

  const { product } = variant;

  const statusLabel =
    product.status === "ACTIVE"
      ? "Activo"
      : product.status === "DRAFT"
        ? "Borrador"
        : "Archivado";

  const totalVariants = product.attributes.length > 0
    ? product.attributes.reduce((acc, attr) => acc * attr.values.length, 1)
    : 1;
  const otherVariantCount = Math.max(0, totalVariants - 1);

  const editProductTrigger = (
    <Button variant="default" size="default" startIcon={<Pencil />}>
      {t(VARIANT_DETAIL_MESSAGES.EDIT_PRODUCT_BUTTON)}
    </Button>
  );

  const editProductTriggerMobile = (
    <Button variant="outline" className="w-full justify-start">
      <Pencil className="h-4 w-4" />
      {t(VARIANT_DETAIL_MESSAGES.EDIT_PRODUCT_BUTTON)}
    </Button>
  );

  return (
    <BaseCard grainy divided rounded="md" size="sm" padding="none">
      {/* ── Header: Datasheet + status badge ─────────────────────────────── */}
      <BaseCardHeader
        icon={<File className="size-4" />}
        title="Datasheet"
        action={
          <Badge variant="outline" size="sm">
            {statusLabel}
          </Badge>
        }
      />

      {/* ── Content ──────────────────────────────────────────────────────── */}
      <BaseCardContent className="flex flex-col gap-4 pb-5">
        {/* Product name + total stock */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-col gap-0.5 min-w-0">
            <Title size="sm">{product.name}</Title>
            {product.description ? (
              <Text size="xs" className="text-muted-foreground">
                {product.description}
              </Text>
            ) : (
              <span className="text-muted-foreground/60 italic text-xs">
                Sin descripción
              </span>
            )}
          </div>
          <div className="shrink-0 flex flex-col items-end gap-px">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground leading-none">
              Total Stock
            </span>
            <span className="text-sm font-bold text-foreground">
              {variant.totalStock} u.
            </span>
          </div>
        </div>

        {/* Attribute pills (this variant only) */}
        {variant.attributeValues.length > 0 && (
          <div className="flex flex-col gap-2">
            {variant.attributeValues.map((av, i) => (
              <div key={i} className="flex flex-col gap-1.5">
                <Text size="2xs" className="text-muted-foreground">
                  {av.attribute.name}
                </Text>
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="outline" size="sm">
                    {av.value}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 2×2 Status grid */}
        <div className="flex flex-col divide-y divide-border border rounded-md">
          {/* Row 0: Precio | Otras variantes */}
          <div className="flex">
            <MetaItem
              keyLabel="Precio"
              value={formatCurrency(variant.price)}
              icon={<Tag className="h-3.5 w-3.5" />}
              iconVariant="primary"
            />
            {otherVariantCount > 0 && (
              <>
                <div className="w-px self-stretch bg-border shrink-0" />
                <MetaItem
                  keyLabel="Otras variantes"
                  value={`${otherVariantCount}`}
                  icon={<Layers className="h-3.5 w-3.5" />}
                  iconVariant="primary"
                />
              </>
            )}
          </div>
          {/* Row 1: Tipo | Estado */}
          <div className="flex">
            <MetaItem
              keyLabel="Tipo"
              value={product.isDigital ? "Digital" : "Físico"}
              icon={
                product.isDigital ? (
                  <Globe className="h-3.5 w-3.5" />
                ) : (
                  <Package className="h-3.5 w-3.5" />
                )
              }
              iconVariant="primary"
            />
            <div className="w-px self-stretch bg-border shrink-0" />
            <MetaItem
              keyLabel="Estado"
              value={statusLabel}
              icon={
                product.status === "ACTIVE" ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : product.status === "DRAFT" ? (
                  <Clock className="h-3.5 w-3.5" />
                ) : (
                  <Archive className="h-3.5 w-3.5" />
                )
              }
              iconVariant={product.status === "ACTIVE" ? "primary" : "muted"}
              showCheck={product.status === "ACTIVE"}
            />
          </div>
          {/* Row 2: Inventario | Promos */}
          <div className="flex">
            <MetaItem
              keyLabel="Inventario"
              value={product.trackInventory ? "Rastreado" : "No rastreado"}
              icon={<Package className="h-3.5 w-3.5" />}
              iconVariant={product.trackInventory ? "primary" : "muted"}
              showCheck={product.trackInventory}
            />
            <div className="w-px self-stretch bg-border shrink-0" />
            <MetaItem
              keyLabel="Promos"
              value={product.allowPromotions ? "Activo" : "Inactivo"}
              icon={<Percent className="h-3.5 w-3.5" />}
              iconVariant={product.allowPromotions ? "primary" : "muted"}
              showCheck={product.allowPromotions}
            />
          </div>
        </div>
      </BaseCardContent>

      {/* ── Footer: Edit product | Add variant | Delete ───────────────────── */}
      <BaseCardFooter align="end">
        {/* Desktop: inline */}
        <div className="hidden xl:flex gap-2 w-full">
          <EditProductForm
            productId={productId}
            storeId={product.storeId}
            trigger={editProductTrigger}
          />
          <div className="flex-1" />
          <Button
            variant="destructive"
            size="sm"
            startIcon={<Trash2 className="size-3.5" />}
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
                <DrawerTitle>{product.name}</DrawerTitle>
              </DrawerHeader>
              <div className="flex flex-col gap-2 p-4">
                <EditProductForm
                  productId={productId}
                  storeId={product.storeId}
                  trigger={editProductTriggerMobile}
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

      {/* ── Delete variant / convert-to-simple dialog ─────────────────────── */}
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

      {/* ── Delete product dialog (simple product case) ────────────────────── */}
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
