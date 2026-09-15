import type { ItemIconVariant } from "@/features/global/types/item.types";

export type ProductStepType = "CREATED" | "STATUS" | "STOCK";

export type IconVariant = ItemIconVariant;

export interface ProductPastItem {
  kind: "past";
  id: string;
  type: ProductStepType;
  label: string;
  createdAt: string;
  iconVariant: IconVariant;
}

export interface ProductFutureItem {
  kind: "future";
  id: string;
  type: ProductStepType;
  label: string;
  iconVariant: IconVariant;
}

export type ProductTimelineItem = ProductPastItem | ProductFutureItem;
