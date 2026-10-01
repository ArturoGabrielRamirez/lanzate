import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { MercadoPagoConnectSkeleton } from "@/features/marketplace/components/mercadopago-connect-skeleton";
import { PaymentsMercadoPagoConnectSection } from "@/features/marketplace/components/payments-mercadopago-connect-section";
import { getStoreHeaderAction } from "@/features/stores/actions/get-store-header.action";
import { PaymentsMinimumsTaxesSection } from "@/features/stores/components/settings/payments/payments-minimums-taxes-section";
import { PaymentsMinimumsTaxesSkeleton } from "@/features/stores/components/settings/payments/payments-minimums-taxes-skeleton";
import { PaymentsPaymentSettingsSection } from "@/features/stores/components/settings/payments/payments-payment-settings-section";
import { PaymentsPaymentSettingsSkeleton } from "@/features/stores/components/settings/payments/payments-payment-settings-skeleton";
import { PaymentsShippingSettingsSection } from "@/features/stores/components/settings/payments/payments-shipping-settings-section";
import { PaymentsShippingSettingsSkeleton } from "@/features/stores/components/settings/payments/payments-shipping-settings-skeleton";
import { PaymentsAccordionProvider } from "@/features/stores/providers/payments-accordion-provider";
import type { StorefrontPageProps } from "@/features/stores/types";

import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("store.settings.payments");
  return { title: t("title"), description: t("description") };
}

export default async function StorePaymentsPage({
  params,
}: StorefrontPageProps) {
  const { subdomain } = await params;

  const storeResult = await getStoreHeaderAction(subdomain);

  if (storeResult.hasError || !storeResult.payload) {
    const locale = await getLocale();
    redirect(`/${locale}/stores`);
  }

  const storeId = storeResult.payload.id;

  return (
    <PaymentsAccordionProvider>
      <div className="flex flex-col gap-6">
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
        <Suspense fallback={<MercadoPagoConnectSkeleton />}>
          <PaymentsMercadoPagoConnectSection storeId={storeId} />
        </Suspense>
      </div>
    </PaymentsAccordionProvider>
  );
}
