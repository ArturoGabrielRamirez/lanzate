"use client";

import {
  Archive,
  CheckCircle2,
  Clock,
  Flame,
  Globe,
  Package,
  Percent,
  Sparkles,
  Star,
  Tag,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import React, { useOptimistic, useState, useTransition } from "react";
import { toast } from "sonner";

import { Badge } from "@/features/global/components/badge/badge";
import {
  BaseCard,
  BaseCardContent,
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
import { Text } from "@/features/global/components/typography/text/text";
import { deleteProductBySubdomainAction } from "@/features/products/actions/delete-product-by-subdomain.action";
import { MetaItem } from "@/features/products/components/admin-detail/meta-item";
import {
  PRODUCT_CARD_ROW_MESSAGES,
  PRODUCT_ERROR_MESSAGES,
} from "@/features/products/constants";
import type { ProductIdentityCardProps } from "@/features/products/types/components";

export function ProductIdentityCard({
  product,
  productId,
  subdomain,
}: ProductIdentityCardProps) {
  const t = useTranslations();
  const router = useRouter();

  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isPendingDelete, startDeleteTransition] = useTransition();
  const [isOptimisticallyDeleting, setOptimisticDeleting] =
    useOptimistic(false);

  function handleDeleteProduct() {
    startDeleteTransition(async () => {
      setOptimisticDeleting(true);
      const result = await deleteProductBySubdomainAction(productId, subdomain);
      if (result.hasError) {
        toast.error(t(result.message ?? PRODUCT_ERROR_MESSAGES.DELETE_FAILED));
        return;
      }
      router.push(`/stores/${subdomain}/products`);
    });
  }

  return (
    <BaseCard rounded="md" size="sm" padding="none" grainy divided>
      <BaseCardHeader
        icon={<Tag className="size-4" />}
        className="gap-y-0"
        title={product.name}
        description={
          product.description ?? (
            <span className="text-muted-foreground/60 italic text-sm">
              Sin descripción
            </span>
          )
        }
      />

      <BaseCardContent className="flex flex-col gap-4 pb-5">
        {/* Attribute pills */}
        {product.attributes.length > 0 && (
          <div className="flex flex-col gap-2">
            {product.attributes.map((attr) => (
              <div key={attr.id} className="flex flex-col gap-1.5">
                <Text size="2xs" className="text-muted-foreground">
                  {attr.name} · {attr.values.length} variantes
                </Text>
                <div className="flex flex-wrap gap-1.5">
                  {attr.values.map((val) => (
                    <Badge key={val.id} variant="outline" size="sm">
                      {val.value}
                    </Badge>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Status + type items */}
        <div className="flex flex-col divide-y divide-border border rounded-md">
          {/* Row 1: identity */}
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
              iconVariant="muted"
            />
          </div>
          {/* Row 2: status + config */}
          <div className="flex">
            <MetaItem
              keyLabel="Estado"
              value={
                product.status === "ACTIVE"
                  ? "Activo"
                  : product.status === "DRAFT"
                    ? "Borrador"
                    : "Archivado"
              }
              icon={
                product.status === "ACTIVE" ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : product.status === "DRAFT" ? (
                  <Clock className="h-3.5 w-3.5" />
                ) : (
                  <Archive className="h-3.5 w-3.5" />
                )
              }
              iconVariant="primary"
              showCheck
            />
            {product.trackInventory && (
              <>
                <div className="w-px self-stretch bg-border shrink-0" />
                <MetaItem
                  keyLabel="Inventario"
                  value="Rastreado"
                  icon={<Package className="h-3.5 w-3.5" />}
                  iconVariant="primary"
                  showCheck
                />
              </>
            )}
          </div>
          {/* Row 3: boolean flags */}
          {(product.allowPromotions ||
            product.isFeatured ||
            product.isNew ||
            product.isOnSale) && (
            <div className="flex">
              {product.allowPromotions && (
                <MetaItem
                  keyLabel="Promos"
                  value="Activo"
                  icon={<Percent className="h-3.5 w-3.5" />}
                  iconVariant="primary"
                  showCheck
                />
              )}
              {product.allowPromotions &&
                (product.isFeatured || product.isNew || product.isOnSale) && (
                  <div className="w-px self-stretch bg-border shrink-0" />
                )}
              {product.isFeatured && (
                <MetaItem
                  keyLabel="Destacado"
                  value="Activo"
                  icon={<Star className="h-3.5 w-3.5" />}
                  iconVariant="primary"
                  showCheck
                />
              )}
              {product.isFeatured && (product.isNew || product.isOnSale) && (
                <div className="w-px self-stretch bg-border shrink-0" />
              )}
              {product.isNew && (
                <MetaItem
                  keyLabel="Nuevo"
                  value="Activo"
                  icon={<Sparkles className="h-3.5 w-3.5" />}
                  iconVariant="primary"
                  showCheck
                />
              )}
              {product.isNew && product.isOnSale && (
                <div className="w-px self-stretch bg-border shrink-0" />
              )}
              {product.isOnSale && (
                <MetaItem
                  keyLabel="Oferta"
                  value="Activo"
                  icon={<Flame className="h-3.5 w-3.5" />}
                  iconVariant="primary"
                  showCheck
                />
              )}
            </div>
          )}
        </div>
      </BaseCardContent>

      {/* Actions */}
      {/* <BaseCardFooter align="end">
        {isMobile ? (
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
                  trigger={
                    <Button variant="outline" className="w-full justify-start">
                      Editar producto
                    </Button>
                  }
                />
                <DrawerClose asChild>
                  <Button
                    variant="destructive"
                    className="w-full justify-start"
                    onClick={() => setIsDeleteOpen(true)}
                    disabled={isOptimisticallyDeleting}
                  >
                    <Trash2 className="h-4 w-4" />
                    Eliminar
                  </Button>
                </DrawerClose>
              </div>
            </DrawerContent>
          </Drawer>
        ) : (
          <div className="flex gap-2 w-full">{actionButtons}</div>
        )}
      </BaseCardFooter> */}

      <Dialog
        open={isDeleteOpen}
        onOpenChange={setIsDeleteOpen}
        responsive="drawer-mobile"
      >
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>
              {t(PRODUCT_CARD_ROW_MESSAGES.DELETE_CONFIRM_TITLE)}
            </DialogTitle>
            <DialogDescription>
              {t(PRODUCT_CARD_ROW_MESSAGES.DELETE_CONFIRM_DESCRIPTION)}
            </DialogDescription>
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
              onClick={handleDeleteProduct}
              isLoading={isPendingDelete || isOptimisticallyDeleting}
            >
              {t(PRODUCT_CARD_ROW_MESSAGES.DELETE_CONFIRM_ACTION)}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </BaseCard>
  );
}
