import type { ButtonProps } from "@/features/global/types/button.types";

export interface ExpandToggleButtonProps
  extends Omit<ButtonProps, "variant" | "children" | "startIcon" | "endIcon" | "onClick"> {
  /** Current state: rotates the chevron and switches the translated aria-label (expand/collapse). */
  isExpanded: boolean;
  onToggle: () => void;
  variant?: ButtonProps["variant"];
}
