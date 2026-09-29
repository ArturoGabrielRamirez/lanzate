import { Lock } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { Button } from "@/features/global/components/button/button";
import { Item } from "@/features/global/components/item/item";
import { Link } from "@/i18n/navigation";

export async function StoreDisabledScreen() {
  const t = await getTranslations("store.disabledScreen");

  return (
    <div className="flex flex-1 items-center justify-center py-16">
      <Item
        layout="vertical"
        variant="ghost"
        padding="md"
        rounded="md"
        icon={<Lock />}
        iconVariant="muted"
        label={t("title")}
        description={
          <div className="flex flex-col items-center">
            <span>{t("description")}</span>
            <Button size="sm" variant="outline" asChild className="mt-2">
              <Link href="/stores">{t("backToStores")}</Link>
            </Button>
          </div>
        }
        className="border border-dashed border-border items-center text-center justify-center max-w-md"
      />
    </div>
  );
}
