import { ShieldAlert, Trash2 } from "lucide-react";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { requireAuth } from "@/features/auth/utils";
import {
  BaseCard,
  BaseCardContent,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import { Item } from "@/features/global/components/item/item";
import { getStoreBySubdomainAction } from "@/features/stores/actions/get-store-by-subdomain.action";
import { DeleteStoreButton } from "@/features/stores/components/delete-store-button";
import { getStoreAccessContextData } from "@/features/stores/data";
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
 *
 * Deleting the store is owner-only at the server (getOwnedStoreByIdData
 * filters strictly by ownerId — no employee permission grants it), so this
 * page is gated the same way: employees never see it, regardless of their
 * can_manage_store permission.
 */
export default async function StoreDangerPage({ params }: StorefrontPageProps) {
  const { subdomain, locale } = await params;
  const t = await getTranslations("store.settings.danger");

  const { dbUser } = await requireAuth();
  const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);

  if (!accessContext || !accessContext.isOwner) {
    redirect(`/${locale}/stores`);
  }

  const result = await getStoreBySubdomainAction(subdomain);

  if (result.hasError || !result.payload) {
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
