import type { ItemIconVariant } from "@/features/global/types/item.types";

export type ProductStepType =
  | "CREATED"
  | "VARIANTS_ADDED"
  | "STOCK_AVAILABLE"
  | "NEEDS_RESTOCK";

export type IconVariant = ItemIconVariant;

export interface ProductPastItem {
  kind: "past";
  id: string;
  type: ProductStepType;
  label: string;
  createdAt: string;
}

export interface ProductFutureItem {
  kind: "future";
  id: string;
  type: ProductStepType;
  label: string;
}

export type ProductTimelineItem = ProductPastItem | ProductFutureItem;
