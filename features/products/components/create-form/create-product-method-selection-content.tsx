"use client";

import { Camera, ClipboardList, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";

import { AccessGate } from "@/features/access/components";
import { ACCESS_PERMISSIONS } from "@/features/access/constants";
import { Button } from "@/features/global/components/button/button";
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
    ? "Alcanzaste el límite mensual de IA de tu plan. Mejorá tu suscripción para seguir usándola."
    : undefined;

  return (
    <DialogContent className="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>¿Cómo querés crear tu producto?</DialogTitle>
        <DialogDescription>
          Elegí cómo vas a ingresar los datos de tu nuevo producto.
        </DialogDescription>
      </DialogHeader>

      <div className="px-1 py-2">
        <RadioGroup
          value={selectedMethod}
          onValueChange={(v) => setSelectedMethod(v as CreateProductMethod)}
          className="grid grid-cols-1 gap-3"
        >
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
                label="Escanear producto"
                description="Tomá una foto y reconocemos los datos automáticamente."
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
                label="Crear con IA"
                description="Describí tu producto y la IA completa el formulario por vos."
                interactive
                hover="primary"
                selected={selectedMethod === "ai"}
                className="w-full"
                onClick={() => setSelectedMethod("ai")}
              />
            </AccessGate>
          </RadioGroupItem>

          {/* Ingresar manualmente */}
          <RadioGroupItem value="manual" asChild>
            <Item
              layout="horizontal"
              size="md"
              icon={<ClipboardList className="size-5" />}
              iconVariant="primary"
              label="Ingresar manualmente"
              description="Completá el formulario con todos los detalles de tu producto."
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
        <Button variant="destructive" onClick={onCancel}>
          Cancelar
        </Button>
        <Button onClick={() => onContinue(selectedMethod)}>
          Continuar
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}
