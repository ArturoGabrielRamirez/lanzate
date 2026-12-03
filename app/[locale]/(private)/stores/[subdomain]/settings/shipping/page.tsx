import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { requireAuth } from "@/features/auth/utils";
import { PaymentsMinimumsTaxesSection } from "@/features/stores/components/settings/payments/payments-minimums-taxes-section";
import { PaymentsMinimumsTaxesSkeleton } from "@/features/stores/components/settings/payments/payments-minimums-taxes-skeleton";
import { PaymentsShippingSettingsSection } from "@/features/stores/components/settings/payments/payments-shipping-settings-section";
import { PaymentsShippingSettingsSkeleton } from "@/features/stores/components/settings/payments/payments-shipping-settings-skeleton";
import { StoreAccessDenied } from "@/features/stores/components/store-access-denied";
import { getStoreAccessContextData } from "@/features/stores/data/get-store-access-context.data";
import { PaymentsAccordionProvider } from "@/features/stores/providers/payments-accordion-provider";
import type { StorefrontPageProps } from "@/features/stores/types";

import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("store.settings.shipping");
  return { title: t("title"), description: t("description") };
}

export default async function StoreShippingPage({ params }: StorefrontPageProps) {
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
    <PaymentsAccordionProvider initialSection="shipping">
      <div className="flex flex-col gap-6">
        <Suspense fallback={<PaymentsShippingSettingsSkeleton />}>
          <PaymentsShippingSettingsSection storeId={storeId} />
        </Suspense>
        <Suspense fallback={<PaymentsMinimumsTaxesSkeleton />}>
          <PaymentsMinimumsTaxesSection storeId={storeId} />
        </Suspense>
      </div>
    </PaymentsAccordionProvider>
  );
}
