import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { getStoreHeaderAction } from "@/features/stores/actions/get-store-header.action";
import { PosAccordionProvider } from "@/features/stores/providers/pos-accordion-provider";
import { PosCheckoutSection } from "@/features/stores/components/settings/pos/pos-checkout-section";
import { PosCheckoutSkeleton } from "@/features/stores/components/settings/pos/pos-checkout-skeleton";
import { PosDisplaySection } from "@/features/stores/components/settings/pos/pos-display-section";
import { PosDisplaySkeleton } from "@/features/stores/components/settings/pos/pos-display-skeleton";
import { PosPermissionsSection } from "@/features/stores/components/settings/pos/pos-permissions-section";
import { PosPermissionsSkeleton } from "@/features/stores/components/settings/pos/pos-permissions-skeleton";
import type { StorefrontPageProps } from "@/features/stores/types";

import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("store.settings.pos");
  return { title: t("title"), description: t("description") };
}

export default async function StorePosSettingsPage({ params }: StorefrontPageProps) {
  const { subdomain } = await params;

  const storeResult = await getStoreHeaderAction(subdomain);

  if (storeResult.hasError || !storeResult.payload) {
    const locale = await getLocale();
    redirect(`/${locale}/stores`);
  }

  const storeId = storeResult.payload.id;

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
