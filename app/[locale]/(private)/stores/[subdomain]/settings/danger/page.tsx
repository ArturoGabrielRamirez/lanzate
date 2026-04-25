import { ShieldAlert, Trash2 } from "lucide-react";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";

import {
  BaseCard,
  BaseCardContent,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import { Item } from "@/features/global/components/item/item";
import { getStoreBySubdomainAction } from "@/features/stores/actions/get-store-by-subdomain.action";
import { DeleteStoreButton } from "@/features/stores/components/delete-store-button";
import type { StorefrontPageProps } from "@/features/stores/types";

import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("store.settings.danger");

  return {
    title: t("title"),
    description: t("description"),
  };
}

/**
 * Store Danger Settings Page
 *
 * Displays irreversible store management actions.
 * Currently provides the ability to permanently delete the store.
 * Auth is handled by the parent layout.
 */
export default async function StoreDangerPage({ params }: StorefrontPageProps) {
  const { subdomain } = await params;
  const t = await getTranslations("store.settings.danger");

  const result = await getStoreBySubdomainAction(subdomain);

  if (result.hasError || !result.payload) {
    const locale = await getLocale();
    redirect(`/${locale}/stores`);
  }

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
