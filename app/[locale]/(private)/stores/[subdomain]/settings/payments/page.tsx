import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { requireAuth } from "@/features/auth/utils";
import { MercadoPagoConnectSkeleton } from "@/features/marketplace/components/mercadopago-connect-skeleton";
import { PaymentsMercadoPagoConnectSection } from "@/features/marketplace/components/payments-mercadopago-connect-section";
import { PaymentsMinimumsTaxesSection } from "@/features/stores/components/settings/payments/payments-minimums-taxes-section";
import { PaymentsMinimumsTaxesSkeleton } from "@/features/stores/components/settings/payments/payments-minimums-taxes-skeleton";
import { PaymentsPaymentSettingsSection } from "@/features/stores/components/settings/payments/payments-payment-settings-section";
import { PaymentsPaymentSettingsSkeleton } from "@/features/stores/components/settings/payments/payments-payment-settings-skeleton";
import { PaymentsReservationDeadlinesSection } from "@/features/stores/components/settings/payments/payments-reservation-deadlines-section";
import { PaymentsShippingSettingsSection } from "@/features/stores/components/settings/payments/payments-shipping-settings-section";
import { PaymentsShippingSettingsSkeleton } from "@/features/stores/components/settings/payments/payments-shipping-settings-skeleton";
import { StoreAccessDenied } from "@/features/stores/components/store-access-denied";
import { getStoreAccessContextData } from "@/features/stores/data/get-store-access-context.data";
import { PaymentsAccordionProvider } from "@/features/stores/providers/payments-accordion-provider";
import type { StorefrontPageProps } from "@/features/stores/types";

import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("store.settings.payments");
  return { title: t("title"), description: t("description") };
}

export default async function StorePaymentsPage({ params }: StorefrontPageProps) {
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
    <PaymentsAccordionProvider>
      <div className="flex flex-col gap-6">
        <Suspense fallback={<MercadoPagoConnectSkeleton />}>
          <PaymentsMercadoPagoConnectSection
            storeId={storeId}
            subdomain={subdomain}
            locale={locale}
            isOwner={accessContext.isOwner}
          />
        </Suspense>
        <Suspense fallback={<PaymentsPaymentSettingsSkeleton />}>
          <PaymentsPaymentSettingsSection
            storeId={storeId}
            subdomain={subdomain}
          />
        </Suspense>
        <Suspense fallback={<PaymentsShippingSettingsSkeleton />}>
          <PaymentsShippingSettingsSection storeId={storeId} />
        </Suspense>
        <Suspense fallback={<PaymentsMinimumsTaxesSkeleton />}>
          <PaymentsMinimumsTaxesSection storeId={storeId} />
        </Suspense>
        <Suspense fallback={null}>
          <PaymentsReservationDeadlinesSection storeId={storeId} />
        </Suspense>
      </div>
    </PaymentsAccordionProvider>
  );
}
