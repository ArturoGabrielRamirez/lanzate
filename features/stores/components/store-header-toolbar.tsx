"use client";

import {
  ArrowLeft,
  ArrowRightLeft,
  Camera,
  MoreHorizontal,
  Share2,
  Package,
  Store as StoreIcon,
  Settings,
  Pencil,
  Trash2,
  Plus,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/features/global/components/button/button";
import { CancelButton } from "@/features/global/components/button/cancel-button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/features/global/components/dialog/dialog";
import { useIsMobile } from "@/features/global/hooks/use-mobile";
import { deleteProductBySubdomainAction } from "@/features/products/actions/delete-product-by-subdomain.action";
import { deleteVariantAction } from "@/features/products/actions/delete-variant.action";
import { getVariantAdminDetailAction } from "@/features/products/actions/get-variant-admin-detail.action";
import { CreateProductForm } from "@/features/products/components/create-form";
import { EditProductForm } from "@/features/products/components/edit-form/edit-product-form";
import { TransferStockDialog } from "@/features/products/components/inventory/transfer-stock-dialog";
import { EditVariantDialog } from "@/features/products/components/variant-form/edit-variant-dialog";
import { PRODUCT_SUCCESS_MESSAGES } from "@/features/products/constants";
import {
  DropDrawer,
  DropDrawerContent,
  DropDrawerItem,
  DropDrawerLabel,
  DropDrawerTrigger,
  DropDrawerGroup,
  DropDrawerSeparator,
} from "@/features/shadcn/components/ui/dropdrawer";
import { cn } from "@/features/shadcn/utils/cn";
import { ShareStoreDialog } from "@/features/stores/components/share-store-dialog";
import { StoreNotifierButton } from "@/features/stores/components/store-notifier-button";
import { MpLogo } from "@/features/marketplace/components/mp-logo";
import { getStoreSettingsPath } from "@/features/stores/constants/routes";
import type { StoreHeaderToolbarProps, StoreHeaderToolbarVariantContext } from "@/features/stores/types/components";
import { Link, useRouter } from "@/i18n/navigation";

/**
 * StoreHeaderToolbar - Toolbar with actions for the store header
 *
 * Provides navigation (go back), sharing, and more options.
 * Responsive: Desktop shows separate buttons, Mobile shows DropDrawer only.
 * Context-aware: shows product or variant actions depending on the current URL.
 */
export function StoreHeaderToolbar({
  store,
  isOwner = true,
  productId,
  variantId,
  subdomain: subdomainProp,
  onEditCover,
  notificationsData,
}: StoreHeaderToolbarProps) {
  const subdomain = subdomainProp ?? store.subdomain;
  const t = useTranslations("store.toolbar");
  const router = useRouter();
  const isMobile = useIsMobile();
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [isDeleteProductOpen, setIsDeleteProductOpen] = useState(false);
  const [isPendingDelete, startDeleteTransition] = useTransition();
  const [isDeleteVariantOpen, setIsDeleteVariantOpen] = useState(false);
  const [isPendingDeleteVariant, startDeleteVariantTransition] = useTransition();
  const [variantCtx, setVariantCtx] = useState<StoreHeaderToolbarVariantContext | null>(null);

  // Fetch variant context when on a variant detail page
  useEffect(() => {
    if (!variantId || !subdomain) {
      setVariantCtx(null);
      return;
    }
    getVariantAdminDetailAction(variantId, subdomain).then((result) => {
      if (result.payload) {
        const v = result.payload;
        setVariantCtx({
          isLastVariant: v.isLastVariant,
          isSimpleProductVariant: v.isLastVariant && v.attributeValues.length === 0,
          sku: v.sku,
        });
      }
    });
  }, [variantId, subdomain]);

  const handleGoBack = () => {
    router.back();
  };

  const handleShare = () => {
    setIsShareOpen(true);
  };

  const handleDeleteProduct = () => {
    setIsDeleteProductOpen(true);
  };

  const handleNewVariant = () => {
    console.log('New variant for product:', productId);
  };

  const confirmDeleteProduct = () => {
    if (!productId || !subdomain) return;

    startDeleteTransition(async () => {
      const result = await deleteProductBySubdomainAction(productId, subdomain);
      if (result.hasError) {
        toast.error(t(result.message ?? 'Failed to delete product'));
        return;
      }
      toast.success(t('productDeleted'));
      router.push(`/stores/${subdomain}/products`);
    });
  };

  const confirmDeleteVariant = () => {
    if (!variantId || !subdomain || !productId) return;

    startDeleteVariantTransition(async () => {
      const result = await deleteVariantAction(variantId, subdomain);
      if (result.hasError) {
        toast.error(t(result.message ?? 'Failed to delete variant'));
        return;
      }
      setIsDeleteVariantOpen(false);
      if (result.payload?.convertedToSimple) {
        toast.success(t(PRODUCT_SUCCESS_MESSAGES.CONVERTED_TO_SIMPLE));
        router.push(`/stores/${subdomain}/products/${productId}`);
      } else {
        toast.success(t('variantDeleted'));
        router.push(`/stores/${subdomain}/products`);
      }
    });
  };

  const bellActive = isOwner && !!notificationsData && notificationsData.totalCount > 0;

  return (
    <div className="flex items-center gap-2 justify-end container mx-auto mt-auto transition-opacity">
      {/* Bell: own wrapper so it escapes dimming when it has notifications */}
      {isOwner && notificationsData && (
        <div className={cn(
          'transition-opacity',
          bellActive ? 'opacity-100' : 'opacity-50 group-hover:opacity-100',
        )}>
          <StoreNotifierButton notificationsData={notificationsData} subdomain={subdomain} />
        </div>
      )}
      {/* Desktop: all actions as inline icon buttons */}
      {!isMobile && (
        <div className="flex items-center gap-2 opacity-50 group-hover:opacity-100 transition-opacity">

          <Button
            variant="default"
            size="icon"
            onClick={handleGoBack}
            aria-label={t("back")}
            tooltip={t("back")}
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="default"
            size="icon"
            onClick={handleShare}
            aria-label={t("share")}
            tooltip={t("share")}
          >
            <Share2 className="h-4 w-4" />
          </Button>
          {isOwner && (
            <CreateProductForm
              storeId={store.id}
              trigger={
                <Button
                  variant="default"
                  size="icon"
                  aria-label={t("createProduct")}
                  tooltip={t("createProduct")}
                >
                  <Package className="h-4 w-4" />
                </Button>
              }
            />
          )}
          {productId && !variantId && isOwner && (
            <EditProductForm
              productId={productId}
              storeId={store.id}
              trigger={
                <Button
                  variant="default"
                  size="icon"
                  aria-label={t("editProduct")}
                  tooltip={t("editProduct")}
                >
                  <Pencil className="h-4 w-4" />
                </Button>
              }
            />
          )}
          {isOwner && onEditCover && (
            <Button
              variant="default"
              size="icon"
              onClick={onEditCover}
              aria-label={t("editCover")}
              tooltip={t("editCover")}
            >
              <Camera className="h-4 w-4" />
            </Button>
          )}
          <Button variant="default" size="icon" aria-label={t("editStore")} tooltip={t("editStore")} disabled>
            <StoreIcon className="h-4 w-4" />
          </Button>
          <Button variant="default" size="icon" aria-label={t("settings")} tooltip={t("settings")} asChild>
            <Link href={getStoreSettingsPath(subdomain)}>
              <Settings className="h-4 w-4" />
            </Link>
          </Button>
          {isOwner && (
            <Button variant="default" size="icon" aria-label={t("mercadopago")} tooltip={t("mercadopago")} asChild>
              <Link href={getStoreSettingsPath(subdomain, "payments")}>
                <MpLogo size={16} />
              </Link>
            </Button>
          )}
        </div>
      )}

      {/* Mobile: DropDrawer only (bell rendered above in its own opacity wrapper) */}
      {isMobile && (
        <div className="opacity-50 group-hover:opacity-100 transition-opacity">
        <DropDrawer>
          <DropDrawerTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              aria-label={t("moreOptions")}
              noTooltip
            >
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropDrawerTrigger>
          <DropDrawerContent>
            <DropDrawerLabel className="flex flex-col">
              <span className="font-semibold text-foreground">{store.name}</span>
              <span className="text-xs text-muted-foreground">{store.subdomain}</span>
            </DropDrawerLabel>
            <DropDrawerSeparator />
            <DropDrawerGroup>
              <DropDrawerItem onClick={handleGoBack}>
                <ArrowLeft className="h-4 w-4 mr-2" />
                {t("back")}
              </DropDrawerItem>
              <DropDrawerItem onClick={handleShare}>
                <Share2 className="h-4 w-4 mr-2" />
                {t("share")}
              </DropDrawerItem>
            </DropDrawerGroup>
            <DropDrawerSeparator />
            <DropDrawerGroup>
              {isOwner && onEditCover && (
                <DropDrawerItem onClick={onEditCover}>
                  <Camera className="h-4 w-4 mr-2" />
                  {t("editCover")}
                </DropDrawerItem>
              )}
              {isOwner && (
                <CreateProductForm
                  storeId={store.id}
                  trigger={
                    <DropDrawerItem>
                      <Package className="h-4 w-4 mr-2" />
                      {t("createProduct")}
                    </DropDrawerItem>
                  }
                />
              )}
              <DropDrawerItem asChild>
                <Link href={getStoreSettingsPath(subdomain)} className="flex items-center">
                  <Settings className="h-4 w-4 mr-2" />
                  {t("settings")}
                </Link>
              </DropDrawerItem>
              {isOwner && (
                <DropDrawerItem asChild>
                  <Link href={getStoreSettingsPath(subdomain, "payments")} className="flex items-center">
                    <MpLogo size={16} className="mr-2" />
                    {t("mercadopago")}
                  </Link>
                </DropDrawerItem>
              )}
            </DropDrawerGroup>

            {/* Variant-level actions (variant detail page) */}
            {variantId && isOwner && (
              <>
                <DropDrawerSeparator />
                <DropDrawerGroup>
                  <EditVariantDialog
                    variantId={variantId!}
                    storeId={store.id}
                    productId={productId!}
                    trigger={
                      <DropDrawerItem>
                        <Pencil className="h-4 w-4 mr-2" />
                        {t("editVariant")}
                      </DropDrawerItem>
                    }
                  />
                  <TransferStockDialog
                    context={{ type: "variant", variantId: variantId!, variantLabel: variantCtx?.sku ?? "" }}
                    storeId={store.id}
                    onTransferComplete={() => router.refresh()}
                    trigger={
                      <DropDrawerItem>
                        <ArrowRightLeft className="h-4 w-4 mr-2" />
                        {t("transferStock")}
                      </DropDrawerItem>
                    }
                  />
                  {variantCtx?.isSimpleProductVariant ? (
                    <DropDrawerItem onClick={handleDeleteProduct} variant="destructive">
                      <Trash2 className="h-4 w-4 mr-2" />
                      {t("deleteProduct")}
                    </DropDrawerItem>
                  ) : (
                    <DropDrawerItem onClick={() => setIsDeleteVariantOpen(true)} variant="destructive">
                      <Trash2 className="h-4 w-4 mr-2" />
                      {t("deleteVariant")}
                    </DropDrawerItem>
                  )}
                </DropDrawerGroup>
              </>
            )}

            {/* Product-level actions (product detail page, not on variant) */}
            {productId && !variantId && isOwner && (
              <>
                <DropDrawerSeparator />
                <DropDrawerGroup>
                  <EditProductForm
                    productId={productId!}
                    storeId={store.id}
                    trigger={
                      <DropDrawerItem>
                        <Pencil className="h-4 w-4 mr-2" />
                        {t("editProduct")}
                      </DropDrawerItem>
                    }
                  />
                  <DropDrawerItem onClick={handleDeleteProduct} variant="destructive">
                    <Trash2 className="h-4 w-4 mr-2" />
                    {t("deleteProduct")}
                  </DropDrawerItem>
                  <DropDrawerItem onClick={handleNewVariant} disabled>
                    <Plus className="h-4 w-4 mr-2" />
                    {t("newVariant")}
                  </DropDrawerItem>
                </DropDrawerGroup>
              </>
            )}
          </DropDrawerContent>
        </DropDrawer>
        </div>
      )}

      {/* Share Dialog */}
      <ShareStoreDialog
        open={isShareOpen}
        onOpenChange={setIsShareOpen}
        subdomain={store.subdomain}
        storeName={store.name}
      />

      {/* Delete Product Dialog */}
      <Dialog open={isDeleteProductOpen} onOpenChange={setIsDeleteProductOpen}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>{t("deleteProductTitle")}</DialogTitle>
            <DialogDescription>{t("deleteProductDescription")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <CancelButton size="sm" onClick={() => setIsDeleteProductOpen(false)} label={t("cancel")} />
            <Button variant="destructive" size="sm" onClick={confirmDeleteProduct} isLoading={isPendingDelete}>
              {t("delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Variant Dialog */}
      <Dialog open={isDeleteVariantOpen} onOpenChange={setIsDeleteVariantOpen}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>{t("deleteVariantTitle")}</DialogTitle>
            <DialogDescription>{t("deleteVariantDescription")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <CancelButton size="sm" onClick={() => setIsDeleteVariantOpen(false)} label={t("cancel")} />
            <Button variant="destructive" size="sm" onClick={confirmDeleteVariant} isLoading={isPendingDeleteVariant}>
              {t("delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
