"use client";

import { Badge } from "@/features/global/components/badge/badge";
import {
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/features/global/components/dialog/dialog";
import { useCreateProductContext } from "@/features/products/hooks";

const STEP_HEADER_CONFIGS: Record<number, { title: string; subtitle: string }> = {
  1: { title: "Información Básica", subtitle: "Ingresa los datos básicos de tu producto" },
  2: { title: "Imágenes del Producto", subtitle: "Sube las imágenes de tu producto. La primera imagen será la principal." },
  3: { title: "Opciones y Variantes", subtitle: "Configura las opciones del producto (talla, color, etc.) para generar variantes con precios individuales." },
  4: { title: "Tipo de Producto", subtitle: "Selecciona si tu producto es físico o digital y configura los detalles específicos." },
  5: { title: "Configuraciones", subtitle: "Configura las opciones adicionales del producto." },
};

const STATUS_CONFIG = {
  DRAFT: { label: "Borrador", variant: "secondary" as const },
  ACTIVE: { label: "Activo", variant: "default" as const },
  ARCHIVED: { label: "Archivado", variant: "outline" as const },
};

export function CreateProductDialogHeader() {
  const { step, values } = useCreateProductContext();
  const config = STEP_HEADER_CONFIGS[step];
  const statusConfig =
    STATUS_CONFIG[values.basicInfo.status as keyof typeof STATUS_CONFIG] ??
    STATUS_CONFIG.DRAFT;

  return (
    <DialogHeader className="px-3 pt-6 pb-2 text-left">
      <div className="flex items-center gap-3">
        <DialogTitle>{config?.title}</DialogTitle>
        {step === 1 && (
          <Badge variant={statusConfig.variant} size="sm">
            {statusConfig.label}
          </Badge>
        )}
      </div>
      <DialogDescription>{config?.subtitle}</DialogDescription>
    </DialogHeader>
  );
}
