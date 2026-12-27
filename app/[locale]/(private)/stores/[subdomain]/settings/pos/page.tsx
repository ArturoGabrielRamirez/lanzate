import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { requireAuth } from "@/features/auth/utils";
import { isCashRegistersAvailable } from "@/features/cash-registers/utils/is-cash-registers-available";
import { PosCashSection } from "@/features/stores/components/settings/pos/pos-cash-section";
import { PosCashSkeleton } from "@/features/stores/components/settings/pos/pos-cash-skeleton";
import { PosCheckoutSection } from "@/features/stores/components/settings/pos/pos-checkout-section";
import { PosCheckoutSkeleton } from "@/features/stores/components/settings/pos/pos-checkout-skeleton";
import { PosDisplaySection } from "@/features/stores/components/settings/pos/pos-display-section";
import { PosDisplaySkeleton } from "@/features/stores/components/settings/pos/pos-display-skeleton";
import { PosPermissionsSection } from "@/features/stores/components/settings/pos/pos-permissions-section";
import { PosPermissionsSkeleton } from "@/features/stores/components/settings/pos/pos-permissions-skeleton";
import { SettingsIndex } from "@/features/stores/components/settings/settings-index";
import { StoreAccessDenied } from "@/features/stores/components/store-access-denied";
import { STORE_SETTINGS_ANCHORS } from "@/features/stores/constants/settings-navigation.constants";
import { getStoreAccessContextData } from "@/features/stores/data/get-store-access-context.data";
import type { StorefrontPageProps } from "@/features/stores/types";

import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("store.settings.pos");
  return { title: t("title"), description: t("description") };
}

export default async function StorePosSettingsPage({ params }: StorefrontPageProps) {
  const { subdomain, locale } = await params;
  const tIndex = await getTranslations("store.settings.index");
  const { dbUser } = await requireAuth();

  const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);
  if (!accessContext) notFound();
  if (accessContext.store.deletedAt) notFound();

  if (!accessContext.isOwner && !accessContext.permissions.can_manage_store) {
    return <StoreAccessDenied storeName={accessContext.store.name} backHref={`/${locale}/stores/${subdomain}`} />;
  }

  const storeId = accessContext.store.id;
  // The cash settings (moved from operations/cash-registers): inside the release flag, and with the
  // permission their save action asks for (owner or can_manage_branches), on top of this page's own.
  const canConfigureCash =
    isCashRegistersAvailable(storeId) && (accessContext.isOwner || accessContext.permissions.can_manage_branches === true);

  return (
    <div className="flex flex-col gap-6">
      <SettingsIndex
        label={tIndex("label")}
        items={[
          { id: STORE_SETTINGS_ANCHORS.POS_CHECKOUT, label: tIndex("checkout") },
          { id: STORE_SETTINGS_ANCHORS.POS_PERMISSIONS, label: tIndex("permissions") },
          { id: STORE_SETTINGS_ANCHORS.POS_DISPLAY, label: tIndex("display") },
          ...(canConfigureCash ? [{ id: STORE_SETTINGS_ANCHORS.POS_CASH, label: tIndex("cash") }] : []),
        ]}
      />
      <Suspense fallback={<PosCheckoutSkeleton />}>
        <PosCheckoutSection storeId={storeId} />
      </Suspense>
      <Suspense fallback={<PosPermissionsSkeleton />}>
        <PosPermissionsSection storeId={storeId} />
      </Suspense>
      <Suspense fallback={<PosDisplaySkeleton />}>
        <PosDisplaySection storeId={storeId} />
      </Suspense>
      {canConfigureCash && (
        <Suspense fallback={<PosCashSkeleton />}>
          <PosCashSection storeId={storeId} />
        </Suspense>
      )}
    </div>
  );
}
