import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { requireAuth } from "@/features/auth/utils";
import { PosCheckoutSection } from "@/features/stores/components/settings/pos/pos-checkout-section";
import { PosCheckoutSkeleton } from "@/features/stores/components/settings/pos/pos-checkout-skeleton";
import { PosDisplaySection } from "@/features/stores/components/settings/pos/pos-display-section";
import { PosDisplaySkeleton } from "@/features/stores/components/settings/pos/pos-display-skeleton";
import { PosPermissionsSection } from "@/features/stores/components/settings/pos/pos-permissions-section";
import { PosPermissionsSkeleton } from "@/features/stores/components/settings/pos/pos-permissions-skeleton";
import { StoreAccessDenied } from "@/features/stores/components/store-access-denied";
import { getStoreAccessContextData } from "@/features/stores/data/get-store-access-context.data";
import { PosAccordionProvider } from "@/features/stores/providers/pos-accordion-provider";
import type { StorefrontPageProps } from "@/features/stores/types";

import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("store.settings.pos");
  return { title: t("title"), description: t("description") };
}

export default async function StorePosSettingsPage({ params }: StorefrontPageProps) {
  const { subdomain, locale } = await params;
  const { dbUser } = await requireAuth();

  const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);
  if (!accessContext) notFound();
  if (accessContext.store.deletedAt) notFound();

  if (!accessContext.isOwner && !accessContext.permissions.can_manage_store) {
    return <StoreAccessDenied storeName={accessContext.store.name} backHref={`/${locale}/stores/${subdomain}`} />;
  }

  const storeId = accessContext.store.id;

  return (
    <PosAccordionProvider>
      <div className="flex flex-col gap-6">
        <Suspense fallback={<PosCheckoutSkeleton />}>
          <PosCheckoutSection storeId={storeId} />
        </Suspense>
        <Suspense fallback={<PosPermissionsSkeleton />}>
          <PosPermissionsSection storeId={storeId} />
        </Suspense>
        <Suspense fallback={<PosDisplaySkeleton />}>
          <PosDisplaySection storeId={storeId} />
        </Suspense>
      </div>
    </PosAccordionProvider>
  );
}
