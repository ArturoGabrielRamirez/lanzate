import { Package } from "lucide-react";
import { useTranslations } from "next-intl";

import { Typography } from "@/features/global/components/typography/typography/typography";

/**
 * What the images card of the product detail shows when the product has none. The gallery shared
 * with the public store has its own empty state; this one is translated and sized for the card.
 */
export function ProductImagesEmptyState() {
  const t = useTranslations("products.ui.imageGallery");

  return (
    <div className="flex h-36 w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-primary bg-muted opacity-50 md:h-72">
      <Package className="h-6 w-6 text-muted-foreground/50" />
      <Typography variant="muted">{t("noImages")}</Typography>
    </div>
  );
}
