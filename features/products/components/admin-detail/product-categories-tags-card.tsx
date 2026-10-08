import { Plus, Tags } from "lucide-react";
import { getTranslations } from "next-intl/server";

import {
  BaseCard,
  BaseCardContent,
  BaseCardFooter,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import { Button } from "@/features/global/components/button/button";
import { Item } from "@/features/global/components/item/item";

export async function ProductCategoriesTagsCard() {
  const t = await getTranslations('products.categoriesCard');
  return (
    <BaseCard rounded="md" size="sm" padding="none" grainy divided>
      <BaseCardHeader
        icon={<Tags className="size-4" />}
        title={t('title')}
      />
      <BaseCardContent>
        <Item
          layout="vertical"
          variant="ghost"
          padding="sm"
          rounded="lg"
          icon={<Tags />}
          label={t('emptyLabel')}
          iconVariant="muted"
          iconSize="md"
          labelSize="md"
          className="border border-dashed border-border"
        />
      </BaseCardContent>
      <BaseCardFooter align="end" className="gap-2">
        <Button size="sm" variant="outline" startIcon={<Plus />} disabled>
          {t('addTagButton')}
        </Button>
        <Button size="sm" variant="outline" startIcon={<Plus />} disabled>
          {t('addCategoryButton')}
        </Button>
      </BaseCardFooter>
    </BaseCard>
  );
}
