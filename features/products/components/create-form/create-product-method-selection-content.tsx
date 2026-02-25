"use client";

import { Camera, ClipboardList, Sparkles } from "lucide-react";
import { useState } from "react";

import {
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/features/global/components/dialog/dialog";
import { Item } from "@/features/global/components/item/item";
import { Button } from "@/features/global/components/button/button";
import {
  RadioGroup,
  RadioGroupItem,
} from "@/features/shadcn/components/ui/radio-group";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/features/shadcn/components/ui/tooltip";
import type {
  CreateProductMethod,
  CreateProductMethodSelectionContentProps,
} from "@/features/products/types";

export function CreateProductMethodSelectionContent({
  onContinue,
  onCancel,
}: CreateProductMethodSelectionContentProps) {
  const [selectedMethod, setSelectedMethod] = useState<CreateProductMethod>("manual");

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
          {/* Escanear producto - próximamente */}
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="w-full">
                  <RadioGroupItem value="scan" disabled asChild>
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
                      className="opacity-50 cursor-not-allowed w-full pointer-events-none"
                    />
                  </RadioGroupItem>
                </span>
              </TooltipTrigger>
              <TooltipContent>Próximamente</TooltipContent>
            </Tooltip>
          </TooltipProvider>

          {/* Crear con IA - próximamente */}
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="w-full">
                  <RadioGroupItem value="ai" disabled asChild>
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
                      className="opacity-50 cursor-not-allowed w-full pointer-events-none"
                    />
                  </RadioGroupItem>
                </span>
              </TooltipTrigger>
              <TooltipContent>Próximamente</TooltipContent>
            </Tooltip>
          </TooltipProvider>

          {/* Ingresar manualmente - habilitado */}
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
              onClick={onContinue}
            />
          </RadioGroupItem>
        </RadioGroup>
      </div>

      <DialogFooter className="flex justify-between flex-row">
        <Button variant="destructive" onClick={onCancel}>
          Cancelar
        </Button>
        <Button onClick={onContinue} disabled={selectedMethod !== "manual"}>
          Continuar
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}
