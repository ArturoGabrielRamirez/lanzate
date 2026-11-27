"use client";

import { Pencil } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/features/global/components/button/button";
import { PopoverDrawer } from "@/features/global/components/popover-drawer/popover-drawer";
import { Text } from "@/features/global/components/typography/text/text";
import { LockedEditPencil } from "@/features/products/components/admin-detail/locked-edit-pencil";
import { StockAdjustForm } from "@/features/products/components/admin-detail/stock-adjust-form";
import { StockPencilLayout } from "@/features/products/components/admin-detail/stock-pencil-layout";
import { PRODUCT_DETAIL_TAB_PARAM, PRODUCT_DETAIL_TABS, PRODUCT_FORM_STEPS } from "@/features/products/constants";
import type { VariantStockAdjustProps } from "@/features/products/types/variant-stock-adjust.types";
import { Link } from "@/i18n/navigation";

/**
 * The stock of a variant in the variants table, with a pencil to add or take out units from the
 * table (a popover on a computer, a panel on a phone).
 *
 * - No pencil if the user cannot manage stock, or if the variant is unlimited (no quantity).
 * - If the product tracks expiry, its stock moves only through batches: the pencil does not
 *   adjust, it explains it and leads to the batches tab of the product.
 */
export function VariantStockAdjust({
  variant,
  storeId,
  subdomain,
  productId,
  canManageStock,
  explainLocked = false,
  canEdit = false,
  unlimitedSection = PRODUCT_FORM_STEPS.OPTIONS_VARIANTS,
  pencilAlign = "inline",
  initialBranchId,
  children,
}: VariantStockAdjustProps) {
  const t = useTranslations("products.stockAdjust");
  const tLocked = useTranslations("products.lockedEdit");
  // The names of the buttons of the batches tab come from its own messages, so the text here
  // cannot say a button the tab no longer has
  const tBatches = useTranslations("store.productExpiry");

  if (!canManageStock || !variant.isStockTracked) {
    if (!explainLocked) return <>{children}</>;

    // Unlimited: there is no quantity to adjust, and whoever can edit the product can start counting
    // it from the form. Otherwise (no permission over stock) there is nothing to offer, only to explain.
    const unlimited = !variant.isStockTracked;
    return (
      <StockPencilLayout
        align={pencilAlign}
        pencil={
          <LockedEditPencil
            title={tLocked(unlimited ? "stockUnlimitedTitle" : "stockNoPermissionTitle")}
            description={tLocked(unlimited ? "stockUnlimitedDescription" : "stockNoPermissionDescription")}
            action={
              unlimited && canEdit
                ? {
                    label: tLocked("startCounting"),
                    productId,
                    storeId,
                    subdomain,
                    canManageStock,
                    section: unlimitedSection,
                  }
                : undefined
            }
          />
        }
      >
        {children}
      </StockPencilLayout>
    );
  }

  // `title`, not `tooltip`: a Button with `tooltip` cannot be the trigger of a panel
  const pencil = (
    <Button
      type="button"
      variant="ghost"
      size="icon-xs"
      aria-label={t("edit")}
      title={t("edit")}
      data-row-interactive="true"
      className="opacity-50 transition-opacity hover:opacity-100 focus-visible:opacity-100"
      onClick={(event) => event.stopPropagation()}
    >
      <Pencil className="size-3" />
    </Button>
  );

  return (
    <StockPencilLayout
      align={pencilAlign}
      pencil={
      <PopoverDrawer
        title={variant.tracksExpiry ? t("batchesTitle") : t("title")}
        description={variant.tracksExpiry ? t("batchesPopoverDescription") : t("description")}
        // The adjust form has its own Cancel; only the notice, which has no button of its own, needs the close one
        closeLabel={variant.tracksExpiry ? t("close") : undefined}
        contentClassName="w-80"
        trigger={pencil}
      >
        {(close) =>
          variant.tracksExpiry ? (
            <div className="flex flex-col gap-3">
              <Text size="xs">
                {t("batchesDescription", {
                  tab: tBatches("batchesTab"),
                  addBatch: tBatches("actions.addBatch"),
                  report: tBatches("actions.report"),
                })}
              </Text>
              <Button asChild onClick={close}>
                {/* scroll={false}: it only changes the tab, the page stays where it is (on a phone it jumped to the top and the change was not noticed) */}
                <Link
                  href={`/stores/${subdomain}/products/${productId}?${PRODUCT_DETAIL_TAB_PARAM}=${PRODUCT_DETAIL_TABS.BATCHES}`}
                  scroll={false}
                >
                  {t("goToBatches")}
                </Link>
              </Button>
            </div>
          ) : (
            <StockAdjustForm variant={variant} storeId={storeId} initialBranchId={initialBranchId} onDone={close} />
          )
        }
      </PopoverDrawer>
      }
    >
      {children}
    </StockPencilLayout>
  );
}
