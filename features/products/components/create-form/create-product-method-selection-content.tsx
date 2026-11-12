"use client";

import { Camera, ClipboardList, FileSpreadsheet, ScanLine, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { AccessGate } from "@/features/access/components";
import { ACCESS_PERMISSIONS } from "@/features/access/constants";
import { Button } from "@/features/global/components/button/button";
import { CancelButton } from "@/features/global/components/button/cancel-button";
import {
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/features/global/components/dialog/dialog";
import { Item } from "@/features/global/components/item/item";
import type {
  CreateProductMethod,
  CreateProductMethodSelectionContentProps,
} from "@/features/products/types";
import {
  RadioGroup,
  RadioGroupItem,
} from "@/features/shadcn/components/ui/radio-group";
import { getAiQuotaStatusAction } from "@/features/subscriptions/actions/get-ai-quota-status.action";

export function CreateProductMethodSelectionContent({
  onContinue,
  onCancel,
}: CreateProductMethodSelectionContentProps) {
  const t = useTranslations("products.create.methodSelection");
  const [selectedMethod, setSelectedMethod] = useState<CreateProductMethod>("manual");
  const [aiAllowed, setAiAllowed] = useState<boolean | null>(null);

  useEffect(() => {
    let mounted = true;

    (async () => {
      const result = await getAiQuotaStatusAction();
      if (!mounted) return;

      setAiAllowed(!result.hasError && result.payload?.allowed === true);
    })();

    return () => {
      mounted = false;
    };
  }, []);

  const aiQuotaDenied = aiAllowed === false;
  const aiQuotaTooltip = aiQuotaDenied
    ? t("aiQuotaTooltip")
    : undefined;

  return (
    <DialogContent className="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>{t("title")}</DialogTitle>
        <DialogDescription>
          {t("description")}
        </DialogDescription>
      </DialogHeader>

      <div className="px-1 py-2 flex flex-col gap-3">
        <RadioGroup
          value={selectedMethod}
          onValueChange={(v) => setSelectedMethod(v as CreateProductMethod)}
          className="grid grid-cols-1 gap-3"
        >
          {/* Código de barras */}
          <RadioGroupItem value="barcode" asChild>
            <Item
              layout="horizontal"
              size="md"
              icon={<ScanLine className="size-5" />}
              iconVariant="primary"
              label={t("barcodeLabel")}
              description={t("barcodeDescription")}
              interactive
              hover="primary"
              selected={selectedMethod === "barcode"}
              className="w-full"
              onClick={() => setSelectedMethod("barcode")}
            />
          </RadioGroupItem>

          {/* Escanear producto */}
          <RadioGroupItem value="scan" asChild>
            <AccessGate
              asChild
              permissions={ACCESS_PERMISSIONS.PRODUCTS_AI_SCAN}
              when={!aiQuotaDenied}
              mode="disable"
              tooltip={aiQuotaTooltip}
            >
              <Item
                layout="horizontal"
                size="md"
                icon={<Camera className="size-5" />}
                iconVariant="primary"
                label={t("scanLabel")}
                description={t("scanDescription")}
                interactive
                hover="primary"
                selected={selectedMethod === "scan"}
                className="w-full"
                onClick={() => setSelectedMethod("scan")}
              />
            </AccessGate>
          </RadioGroupItem>

          {/* Crear con IA */}
          <RadioGroupItem value="ai" asChild>
            <AccessGate
              asChild
              permissions={ACCESS_PERMISSIONS.PRODUCTS_AI_CREATE}
              when={!aiQuotaDenied}
              mode="disable"
              tooltip={aiQuotaTooltip}
            >
              <Item
                layout="horizontal"
                size="md"
                icon={<Sparkles className="size-5" />}
                iconVariant="primary"
                label={t("aiLabel")}
                description={t("aiDescription")}
                interactive
                hover="primary"
                selected={selectedMethod === "ai"}
                className="w-full"
                onClick={() => setSelectedMethod("ai")}
              />
            </AccessGate>
          </RadioGroupItem>

          {/* Importar desde archivo */}
          <RadioGroupItem value="import" asChild>
            <Item
              layout="horizontal"
              size="md"
              icon={<FileSpreadsheet className="size-5" />}
              iconVariant="primary"
              label={t("importLabel")}
              description={t("importDescription")}
              interactive
              hover="primary"
              selected={selectedMethod === "import"}
              className="w-full"
              onClick={() => setSelectedMethod("import")}
            />
          </RadioGroupItem>

          {/* Ingresar manualmente */}
          <RadioGroupItem value="manual" asChild>
            <Item
              layout="horizontal"
              size="md"
              icon={<ClipboardList className="size-5" />}
              iconVariant="primary"
              label={t("manualLabel")}
              description={t("manualDescription")}
              interactive
              hover="primary"
              selected={selectedMethod === "manual"}
              className="w-full"
              onClick={() => setSelectedMethod("manual")}
            />
          </RadioGroupItem>
        </RadioGroup>
      </div>

      <DialogFooter className="flex justify-between flex-row">
        <CancelButton onClick={onCancel} label={t("cancel")} />
        <Button onClick={() => onContinue(selectedMethod)}>
          {t("continue")}
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}
