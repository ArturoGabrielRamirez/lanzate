import type { ButtonProps } from "@/features/global/types/button.types";

export interface CancelButtonProps
  extends Omit<ButtonProps, "variant" | "startIcon"> {
  /** Overrides the default translated "Cancel" label (falls back to children, then global.actions.cancel). */
  label?: string;
  /** Renders icon-only (no text), auto-sizes to "icon-sm" unless size is overridden, and derives aria-label/tooltip from the resolved label. */
  iconOnly?: boolean;
  /** Text on desktop, only the X on a phone (a three-button step footer). */
  iconOnlyOnMobile?: boolean;
  /** Escape hatch for the rare non-destructive case. Defaults to "destructive". */
  variant?: ButtonProps["variant"];
}
