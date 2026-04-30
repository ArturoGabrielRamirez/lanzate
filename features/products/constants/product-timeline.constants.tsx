import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  FileText,
  Layers,
  Package,
  PackageCheck,
} from "lucide-react";

import type { IconVariant, ProductStepType } from "@/features/products/types/product-timeline.types";

import type { ReactNode } from "react";


export const PRODUCT_STEP_CONFIG: Record<
  ProductStepType,
  { icon: ReactNode; iconVariant: IconVariant }
> = {
  CREATED: { icon: <Package className="h-4 w-4" />, iconVariant: "success" },
  VARIANTS_ADDED: { icon: <Layers className="h-4 w-4" />, iconVariant: "success" },
  STOCK_AVAILABLE: { icon: <PackageCheck className="h-4 w-4" />, iconVariant: "success" },
  NEEDS_RESTOCK: { icon: <AlertTriangle className="h-4 w-4" />, iconVariant: "warning" },
};

export const PRODUCT_STATUS_CONFIG: Record<
  string,
  { icon: ReactNode; iconVariant: IconVariant }
> = {
  ACTIVE: { icon: <CheckCircle2 className="h-6 w-6" />, iconVariant: "success" },
  DRAFT: { icon: <FileText className="h-6 w-6" />, iconVariant: "muted" },
  ARCHIVED: { icon: <Archive className="h-6 w-6" />, iconVariant: "muted" },
};

export const PRODUCT_STATUS_LABEL: Record<string, string> = {
  ACTIVE: "Activo",
  DRAFT: "Borrador",
  ARCHIVED: "Archivado",
};
