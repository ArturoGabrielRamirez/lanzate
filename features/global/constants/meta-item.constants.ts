import type { DotColor } from "@/features/global/types/meta-item.types";

export const DOT_COLOR_CLASS: Record<DotColor, string> = {
  success: "bg-green-500",
  warning: "bg-yellow-500",
  info: "bg-blue-500",
  error: "bg-destructive",
};
