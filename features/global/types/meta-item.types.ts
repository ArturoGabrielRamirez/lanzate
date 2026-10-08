import type { ItemIconVariant } from "@/features/global/types/item.types";

import type React from "react";


export type DotColor = "success" | "warning" | "info" | "error";

export interface MetaItemProps {
  keyLabel: string;
  value: string;
  icon: React.ReactNode;
  iconVariant?: ItemIconVariant;
  dotColor?: DotColor;
  showCheck?: boolean;
}
