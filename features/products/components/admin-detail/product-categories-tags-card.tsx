import { Plus, Tags } from "lucide-react";

import {
  BaseCard,
  BaseCardContent,
  BaseCardFooter,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import { Button } from "@/features/global/components/button/button";
import { Item } from "@/features/global/components/item/item";

export function ProductCategoriesTagsCard() {
  return (
    <BaseCard rounded="md" size="sm" padding="none" grainy divided>
      <BaseCardHeader
        icon={<Tags className="size-4" />}
        title="Categorías y etiquetas"
      />
      <BaseCardContent>
        <Item
          layout="vertical"
          variant="ghost"
          padding="sm"
          rounded="lg"
          icon={<Tags />}
          label="Sin categorías ni etiquetas"
          iconVariant="muted"
          iconSize="md"
          labelSize="md"
          className="border border-dashed border-border"
        />
      </BaseCardContent>
      <BaseCardFooter align="end" className="gap-2">
        <Button size="sm" variant="outline" startIcon={<Plus />} disabled>
          Agregar etiqueta
        </Button>
        <Button size="sm" variant="outline" startIcon={<Plus />} disabled>
          Agregar categoría
        </Button>
      </BaseCardFooter>
    </BaseCard>
  );
}
