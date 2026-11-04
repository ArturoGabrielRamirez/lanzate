import { ShieldAlert, Trash2 } from "lucide-react";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { requireAuth } from "@/features/auth/utils";
import {
  BaseCard,
  BaseCardContent,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import { Item } from "@/features/global/components/item/item";
import { notFoundOrThrow } from "@/features/global/utils/not-found-or-throw";
import { getStoreBySubdomainAction } from "@/features/stores/actions/get-store-by-subdomain.action";
import { DeleteStoreButton } from "@/features/stores/components/delete-store-button";
import { StoreAccessDenied } from "@/features/stores/components/store-access-denied";
import { getStoreAccessContextData } from "@/features/stores/data/get-store-access-context.data";
import type { StorefrontPageProps } from "@/features/stores/types";

import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("store.settings.danger");

  return {
    title: t("title"),
    description: t("description"),
  };
}

export default async function StoreDangerPage({ params }: StorefrontPageProps) {
  const { subdomain, locale } = await params;
  const t = await getTranslations("store.settings.danger");
  const { dbUser } = await requireAuth();

  const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);
  if (!accessContext) notFound();
  if (accessContext.store.deletedAt) notFound();

  // Store deletion is owner-only — no employee permission grants this
  if (!accessContext.isOwner) {
    return <StoreAccessDenied storeName={accessContext.store.name} backHref={`/${locale}/stores/${subdomain}`} />;
  }

  const result = await getStoreBySubdomainAction(subdomain);
  if (result.hasError || !result.payload) notFoundOrThrow(result);

  const store = result.payload;

  return (
    <BaseCard variant="destructive" rounded="md" grainy divided>
      <BaseCardHeader
        title={t("title")}
        description={t("description")}
        icon={<ShieldAlert />}
      />
      <BaseCardContent className="flex flex-col gap-3">
        <Item
          variant="destructive"
          rounded="md"
          padding="md"
          size="sm"
          grainy
          icon={<Trash2 />}
          iconVariant="destructive"
          label={t("deleteStore.title")}
          description={t("deleteStore.description")}
          suffix={<DeleteStoreButton store={store} />}
        />
      </BaseCardContent>
    </BaseCard>
  );
}
