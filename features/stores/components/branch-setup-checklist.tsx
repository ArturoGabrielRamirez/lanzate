import {
  AlertTriangle,
  Clock,
  Edit,
  ImageIcon,
  MapPin,
  Phone,
} from "lucide-react";
import { getTranslations } from "next-intl/server";

import { Button } from "@/features/global/components/button/button";
import { Item } from "@/features/global/components/item/item";
import { getBranchesSetupStatusAction } from "@/features/stores/actions/get-branches-setup-status.action";
import { BranchEditButton } from "@/features/stores/components/branch-edit-button";
import { BranchSetupChecklistGroup } from "@/features/stores/components/branch-setup-checklist-group";
import { BranchSetupChecklistShell } from "@/features/stores/components/branch-setup-checklist-shell";
import { EditStoreImagesButton } from "@/features/stores/components/edit-store-images-button";
import type {
  BranchSetupChecklistPart,
  BranchSetupChecklistProps,
  BranchSetupStatus,
  ChecklistItemConfig,
} from "@/features/stores/types/branch-setup.types";

const PAYMENT_METHODS_STEP = 6;

/**
 * BranchSetupChecklist
 *
 * Server component that shows incomplete setup items for every active
 * branch of the store (main and secondary alike) on the store dashboard.
 * Fetches setup status per branch and renders:
 * - a dismissible checklist card per branch for contact/address/opening
 *   hours (+ store images, only on the main branch's card)
 * - a separate, non-dismissible warning banner per branch missing payment
 *   methods — that one can leave a branch unsellable from the storefront,
 *   so it stays visible until it's actually resolved, unlike the rest.
 *
 * Renders nothing when every branch is fully set up, and — via
 * BranchSetupChecklistGroup — collapses out of the DOM entirely (instead
 * of leaving an empty gap-3 wrapper) once every checklist card has been
 * dismissed client-side and no payment warning remains.
 */
export async function BranchSetupChecklist({
  storeId,
  part = "all",
  statuses,
}: BranchSetupChecklistProps) {
  const t = await getTranslations("store.branchSetup");

  let loaded = statuses;
  if (!loaded) {
    const result = await getBranchesSetupStatusAction(storeId);
    if (result.hasError || !result.payload) {
      return null;
    }
    loaded = result.payload;
  }

  const ctaLabel = t("items.cta");

  const results = loaded.map((status) =>
    renderBranchSetupCards(status, storeId, ctaLabel, t, part)
  );

  const cards = results.map((r) => r.element);

  if (!cards.some(Boolean)) {
    return null;
  }

  // Payment warnings alone: never dismissible, so no group (nothing to hide), just a full width stack
  if (part === "payment") {
    return <div className="mb-4 flex flex-col gap-4">{cards}</div>;
  }

  const dismissKeys = results
    .map((r) => r.dismissKey)
    .filter((key): key is string => key !== null);
  const hasAnyPaymentWarning = results.some((r) => r.hasPaymentWarning);

  return (
    <BranchSetupChecklistGroup
      dismissKeys={dismissKeys}
      hasAnyPaymentWarning={hasAnyPaymentWarning}
    >
      {cards}
    </BranchSetupChecklistGroup>
  );
}

function renderBranchSetupCards(
  status: BranchSetupStatus,
  storeId: string,
  ctaLabel: string,
  t: Awaited<ReturnType<typeof getTranslations>>,
  part: BranchSetupChecklistPart
): {
  element: React.ReactNode;
  dismissKey: string | null;
  hasPaymentWarning: boolean;
} {
  const {
    branchId,
    branchName,
    isMain,
    hasContact,
    hasAddress,
    hasOpeningHours,
    hasImages,
    hasPaymentMethods,
    logoUrl,
    coverImage,
  } = status;

  const checklistComplete =
    hasContact && hasAddress && hasOpeningHours && (!isMain || hasImages);

  const items: ChecklistItemConfig[] = [];

  if (!hasContact) {
    items.push({
      icon: Phone,
      label: t("items.contact.label"),
      description: t("items.contact.description"),
      step: 2,
    });
  }

  if (!hasAddress) {
    items.push({
      icon: MapPin,
      label: t("items.address.label"),
      description: t("items.address.description"),
      step: 3,
    });
  }

  if (!hasOpeningHours) {
    items.push({
      icon: Clock,
      label: t("items.openingHours.label"),
      description: t("items.openingHours.description"),
      step: 5,
    });
  }

  const dismissKey = `${storeId}:${branchId}`;

  const checklistCard = checklistComplete || part === "payment" ? null : (
    <BranchSetupChecklistShell
      key={`checklist-${branchId}`}
      title={t("titleNamed", { name: branchName })}
      description={
        isMain
          ? t("description")
          : t("descriptionNamed", { name: branchName })
      }
      dismissKey={dismissKey}
      labels={{
        tag: t("tag"),
        minimize: t("minimize"),
        expand: t("expand"),
        dismiss: t("dismiss"),
      }}
    >
      {isMain && !hasImages && (
        <Item
          layout="horizontal"
          size="sm"
          padding="sm"
          variant="info"
          rounded="none"
          iconRounded="none"
          icon={<ImageIcon />}
          iconVariant="info"
          iconSize="xl"
          label={t("items.images.label")}
          description={t("items.images.description")}
          suffix={
            <div className="flex flex-col gap-1 sm:gap-2">
              <EditStoreImagesButton
                storeId={storeId}
                mediaType="logo"
                currentImageUrl={logoUrl}
                trigger={
                  <Button size="xs" variant="outline" startIcon={<ImageIcon />} hideTextOnMobile>
                    {t("items.images.logoBtn")}
                  </Button>
                }
              />
              <EditStoreImagesButton
                storeId={storeId}
                mediaType="cover"
                currentImageUrl={coverImage}
                trigger={
                  <Button size="xs" variant="default" startIcon={<Edit />} hideTextOnMobile>
                    {t("items.images.coverBtn")}
                  </Button>
                }
              />
            </div>
          }
        />
      )}
      {items.map((item) => (
        <Item
          key={item.step}
          layout="horizontal"
          size="sm"
          padding="sm"
          variant="info"
          rounded="none"
          iconRounded="none"
          icon={<item.icon />}
          iconVariant="info"
          iconSize="xl"
          label={item.label}
          description={item.description}
          suffix={
            <BranchEditButton
              branchId={branchId}
              storeId={storeId}
              initialStep={item.step}
              ctaLabel={ctaLabel}
            />
          }
        />
      ))}
    </BranchSetupChecklistShell>
  );

  const paymentWarning = hasPaymentMethods || part === "setup" ? null : (
    <Item
      key={`payment-warning-${branchId}`}
      layout="horizontal"
      size="sm"
      padding="sm"
      variant="warning"
      rounded="none"
      iconRounded="none"
      icon={<AlertTriangle />}
      iconVariant="warning"
      iconSize="xl"
      label={t("paymentWarning.labelNamed", { name: branchName })}
      description={t("paymentWarning.description")}
      suffix={
        <BranchEditButton
          branchId={branchId}
          storeId={storeId}
          initialStep={PAYMENT_METHODS_STEP}
          ctaLabel={ctaLabel}
        />
      }
    />
  );

  if (!checklistCard && !paymentWarning) {
    return { element: null, dismissKey: null, hasPaymentWarning: false };
  }

  return {
    element: (
      <div key={branchId} className="flex flex-col gap-4">
        {checklistCard}
        {paymentWarning}
      </div>
    ),
    dismissKey: checklistCard ? dismissKey : null,
    hasPaymentWarning: paymentWarning !== null,
  };
}
