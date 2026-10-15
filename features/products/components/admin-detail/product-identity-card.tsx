"use client";

import {
  Archive,
  CalendarClock,
  CheckCircle2,
  Clock,
  File,
  Globe,
  Package,
  Percent,
  Plus,
  Sparkles,
  Star,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import React, { useOptimistic, useState, useTransition } from "react";
import { toast } from "sonner";

import { Badge } from "@/features/global/components/badge/badge";
import {
  BaseCard,
  BaseCardContent,
  BaseCardFooter,
  BaseCardHeader,
} from "@/features/global/components/base-card";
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
import { MetaItem } from "@/features/global/components/meta-item";
import { Text } from "@/features/global/components/typography/text/text";
import { Title } from "@/features/global/components/typography/title/title";
import { Typography } from "@/features/global/components/typography/typography/typography";
import { deleteProductBySubdomainAction } from "@/features/products/actions/delete-product-by-subdomain.action";
import { updateProductAction } from "@/features/products/actions/update-product.action";
import {
  PRODUCT_CARD_ROW_MESSAGES,
  PRODUCT_ERROR_MESSAGES,
  PRODUCT_STATUS_MESSAGES,
  VARIANT_DETAIL_MESSAGES,
} from "@/features/products/constants";
import type { ProductIdentityCardProps } from "@/features/products/types/components";
import { Input } from "@/features/shadcn/components/ui/input";
import { Switch } from "@/features/shadcn/components/ui/switch";
import { Link } from "@/i18n/navigation";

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

  // Expiry tracking state — local optimistic state before server confirms
  const [tracksExpiry, setTracksExpiry] = useState(product.tracksExpiry ?? false);
  const [expiryAlertDaysOverride, setExpiryAlertDaysOverride] = useState<string>(
    product.expiryAlertDaysOverride?.toString() ?? '',
  );
  const [isExpiryPending, startExpiryTransition] = useTransition();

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

  function handleTracksExpiryToggle(checked: boolean) {
    setTracksExpiry(checked);
    startExpiryTransition(async () => {
      const result = await updateProductAction(productId, {
        basicInfo: { tracksExpiry: checked },
      });
      if (result.hasError) {
        // Revert on failure
        setTracksExpiry(!checked);
        toast.error(t('errors.generic'));
      }
      // Re-fetch server components so the batch tab appears/disappears immediately
      router.refresh();
    });
  }

  function handleExpiryOverrideBlur() {
    const parsed = parseInt(expiryAlertDaysOverride, 10);
    const value = isNaN(parsed) ? null : parsed;
    startExpiryTransition(async () => {
      await updateProductAction(productId, {
        basicInfo: { expiryAlertDaysOverride: value },
      });
    });
  }

  const statusLabel = t(PRODUCT_STATUS_MESSAGES[product.status as keyof typeof PRODUCT_STATUS_MESSAGES]);

  return (
    <BaseCard rounded="md" size="sm" padding="none" grainy divided>
      <BaseCardHeader
        icon={<File className="size-4" />}
        className="gap-y-0"
        title={t('products.detail.datasheetTitle')}
        action={
          <Badge variant="outline" size="sm">
            {statusLabel}
          </Badge>
        }
      />

      <BaseCardContent className="flex flex-col gap-4 pb-5">
        {/* Entity name + description + total stock */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-col gap-0.5 min-w-0">
            <Title size="sm">{product.name}</Title>
            {product.description ? (
              <Text size="xs" className="text-muted-foreground">
                {product.description}
              </Text>
            ) : (
              <span className="text-muted-foreground/60 italic text-xs">
                {t('products.detail.noDescription')}
              </span>
            )}
          </div>
          <div className="shrink-0 flex flex-col items-end gap-px">
            <Typography as="span" variant="eyebrow-sm" weight="semibold" className="tracking-wider leading-none">
              {t('products.detail.totalStock')}
            </Typography>
            <span className="text-sm font-bold text-foreground">
              {product.totalStock} u.
            </span>
          </div>
        </div>

        {/* Attribute pills */}
        {product.attributes.length > 0 && (
          <div className="flex flex-col gap-2">
            {product.attributes.map((attr) => (
              <div key={attr.id} className="flex flex-col gap-1.5">
                <Text size="2xs" className="text-muted-foreground">
                  {attr.name} · {t('products.cardRow.variantsCount', { count: attr.values.length })}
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
          {/* Row 1: TIPO | ESTADO */}
          <div className="flex">
            <MetaItem
              keyLabel={t('products.detail.type')}
              value={product.isDigital ? t('products.detail.digital') : t('products.detail.physical')}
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
              keyLabel={t('products.detail.statusLabel')}
              value={t(PRODUCT_STATUS_MESSAGES[product.status as keyof typeof PRODUCT_STATUS_MESSAGES])}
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
          {/* Row 2: INVENTARIO | PROMOS */}
          <div className="flex">
            <MetaItem
              keyLabel={t('products.detail.inventoryLabel')}
              value={product.trackInventory ? t('products.detail.tracked') : t('products.detail.notTracked')}
              icon={<Package className="h-3.5 w-3.5" />}
              iconVariant={product.trackInventory ? "primary" : "muted"}
              showCheck={product.trackInventory}
            />
            <div className="w-px self-stretch bg-border shrink-0" />
            <MetaItem
              keyLabel={t('products.detail.promosLabel')}
              value={product.allowPromotions ? t('products.detail.active') : t('products.detail.inactive')}
              icon={<Percent className="h-3.5 w-3.5" />}
              iconVariant={product.allowPromotions ? "primary" : "muted"}
              showCheck={product.allowPromotions}
            />
          </div>
          {/* Row 3: DESTACADO | NUEVO */}
          <div className="flex">
            <MetaItem
              keyLabel={t('products.detail.featuredLabel')}
              value={product.isFeatured ? t('products.detail.active') : t('products.detail.inactive')}
              icon={<Star className="h-3.5 w-3.5" />}
              iconVariant={product.isFeatured ? "primary" : "muted"}
              showCheck={product.isFeatured}
            />
            <div className="w-px self-stretch bg-border shrink-0" />
            <MetaItem
              keyLabel={t('products.detail.newLabel')}
              value={product.isNew ? t('products.detail.active') : t('products.detail.inactive')}
              icon={<Sparkles className="h-3.5 w-3.5" />}
              iconVariant={product.isNew ? "primary" : "muted"}
              showCheck={product.isNew}
            />
          </div>
        </div>

        {/* ── Expiry tracking section ── */}
        <div className="flex flex-col gap-2 rounded-md border p-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
              <div className="flex flex-col gap-0.5">
                <span className="text-sm font-medium leading-none">
                  {t('store.productExpiry.tracksExpiry.label')}
                </span>
                <span className="text-xs text-muted-foreground">
                  {t('store.productExpiry.tracksExpiry.description')}
                </span>
              </div>
            </div>
            <Switch
              checked={tracksExpiry}
              onCheckedChange={handleTracksExpiryToggle}
              disabled={isExpiryPending}
            />
          </div>

          {/* Override threshold — only shown when tracksExpiry is enabled */}
          {tracksExpiry && (
            <div className="flex items-center justify-between gap-3 pt-2 border-t border-dashed">
              <div className="flex flex-col gap-0.5">
                <span className="text-xs font-medium leading-none">
                  {t('store.productExpiry.expiryAlertDaysOverride.label')}
                </span>
                <span className="text-xs text-muted-foreground">
                  {t('store.productExpiry.expiryAlertDaysOverride.description')}
                </span>
              </div>
              <Input
                type="number"
                min={1}
                step={1}
                className="w-24 text-right"
                value={expiryAlertDaysOverride}
                placeholder="—"
                onChange={(e) => setExpiryAlertDaysOverride(e.target.value)}
                onBlur={handleExpiryOverrideBlur}
                disabled={isExpiryPending}
              />
            </div>
          )}
        </div>
      </BaseCardContent>

      <BaseCardFooter align="end">
        <Link href={`/stores/${subdomain}/products/${productId}`}>
          <Button variant="outline" size="sm" startIcon={<Plus className="size-3.5" />}>
            {t(VARIANT_DETAIL_MESSAGES.ADD_VARIANT_BUTTON)}
          </Button>
        </Link>
        <div className="flex-1" />
        <Button
          variant="destructive"
          size="sm"
          startIcon={<Trash2 className="size-3.5" />}
          onClick={() => setIsDeleteOpen(true)}
          disabled={isPendingDelete || isOptimisticallyDeleting}
        >
          {t(PRODUCT_CARD_ROW_MESSAGES.DELETE_BUTTON)}
        </Button>
      </BaseCardFooter>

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
            <CancelButton
              size="sm"
              onClick={() => setIsDeleteOpen(false)}
              disabled={isPendingDelete || isOptimisticallyDeleting}
              label={t(PRODUCT_CARD_ROW_MESSAGES.DELETE_CONFIRM_CANCEL)}
            />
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
