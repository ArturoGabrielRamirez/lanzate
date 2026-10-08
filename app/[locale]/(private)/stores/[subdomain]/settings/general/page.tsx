import { notFound } from "next/navigation";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { requireAuth } from "@/features/auth/utils";
import { getStoreHeaderAction } from "@/features/stores/actions/get-store-header.action";
import { GeneralSettingsFetcher } from "@/features/stores/components/settings/general/general-settings-fetcher";
import { GeneralSettingsSkeleton } from "@/features/stores/components/settings/general/general-settings-skeleton";
import { StoreAccessDenied } from "@/features/stores/components/store-access-denied";
import { getStoreAccessContextData } from "@/features/stores/data";
import type { StorefrontPageProps } from "@/features/stores/types";

import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("store.settings.general");
  return { title: t("title"), description: t("description") };
}

export default async function StoreGeneralPage({
  params,
}: StorefrontPageProps) {
  const { subdomain, locale } = await params;

  const { dbUser } = await requireAuth();

  const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);

  if (!accessContext) notFound();
  if (accessContext.store.deletedAt) notFound();

  if (!accessContext.isOwner && !accessContext.permissions.can_manage_store) {
    return (
      <StoreAccessDenied
        storeName={accessContext.store.name}
        backHref={`/${locale}/stores/${subdomain}`}
      />
    );
  }

  const storeResult = await getStoreHeaderAction(subdomain);

  if (storeResult.hasError || !storeResult.payload) {
    const locale = await getLocale();
    redirect(`/${locale}/stores`);
  }

  return (
    <Suspense fallback={<GeneralSettingsSkeleton />}>
      <GeneralSettingsFetcher storeId={storeResult.payload.store.id} />
    </Suspense>
  );
}
