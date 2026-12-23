"use client";

import { useTranslations } from "next-intl";

import { Badge } from "@/features/global/components/badge/badge";
import {
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/features/global/components/dialog/dialog";
import { ConceptHelpPanel, ConceptHelpToggle } from "@/features/onboarding/guides/components/concept-help-button";
import { useCreateProductContext } from "@/features/products/hooks";
import { Collapsible } from "@/features/shadcn/components/ui/collapsible";

const STATUS_VARIANTS = {
  DRAFT: "secondary" as const,
  ACTIVE: "default" as const,
  ARCHIVED: "outline" as const,
};

interface CreateProductDialogHeaderProps {
  /** Open state of the "?" panel, owned by the form content so Esc can close just the panel. Omit it and the header keeps its own. */
  helpOpen?: boolean;
  onHelpOpenChange?: (open: boolean) => void;
}

export function CreateProductDialogHeader({ helpOpen, onHelpOpenChange }: CreateProductDialogHeaderProps = {}) {
  const { step, values } = useCreateProductContext();
  const tHeader = useTranslations("products.create.dialogHeader");
  const tStatus = useTranslations("products.status");
  const tModel = useTranslations("onboarding.guides.productModel");

  const status = ((values.basicInfo.status as string) ?? "DRAFT") as keyof typeof STATUS_VARIANTS;
  const stepKey = String(step) as "1" | "2" | "3" | "4";

  const configs: Record<string, { title: string; subtitle: string }> = {
    "1": { title: tHeader("1.title"), subtitle: tHeader("1.subtitle") },
    "2": { title: tHeader("2.title"), subtitle: tHeader("2.subtitle") },
    "3": { title: tHeader("3.title"), subtitle: tHeader("3.subtitle") },
    "4": { title: tHeader("4.title"), subtitle: tHeader("4.subtitle") },
  };

  const config = configs[stepKey];

  return (
    <DialogHeader className="px-3 pt-6 pb-2">
      {/* `contents`: the root only carries the open state of the "?" (it closes when the step changes) */}
      <Collapsible key={step} open={helpOpen} onOpenChange={onHelpOpenChange} className="contents">
        <div className="flex items-center justify-center gap-3 lg:justify-start">
          <DialogTitle>{config?.title}</DialogTitle>
          {step === 3 && <ConceptHelpToggle label={tModel("helpLabel")} />}
          {step === 1 && (
            <Badge variant={STATUS_VARIANTS[status] ?? STATUS_VARIANTS.DRAFT} size="sm">
              {tStatus(status.toLowerCase() as "draft" | "active" | "archived")}
            </Badge>
          )}
        </div>
        <DialogDescription>{config?.subtitle}</DialogDescription>
        {step === 3 && <ConceptHelpPanel variant="productModel" />}
      </Collapsible>
    </DialogHeader>
  );
}
