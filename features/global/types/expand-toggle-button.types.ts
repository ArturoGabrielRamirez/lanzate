import type { ButtonProps } from "@/features/global/types/button.types";

import type { MouseEvent } from "react";


export interface ExpandToggleButtonProps
  extends Omit<ButtonProps, "variant" | "children" | "startIcon" | "endIcon" | "onClick" | "onToggle"> {
  /** Current state: rotates the chevron and switches the translated aria-label (expand/collapse). */
  isExpanded: boolean;
  /** Receives the click event so rows can `stopPropagation` before toggling. */
  onToggle: (event: MouseEvent<HTMLButtonElement>) => void;
  variant?: ButtonProps["variant"];
}
