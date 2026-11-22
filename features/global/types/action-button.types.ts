import type { ButtonProps } from "@/features/global/types/button.types";

import type { LucideIcon } from "lucide-react";

/** The actions a dialog or form button can take. Each one has a fixed icon, variant and default text. */
export type ActionKind =
  | "cancel"
  | "back"
  | "next"
  | "finish"
  | "save"
  | "create"
  | "confirm"
  | "delete"
  | "close"
  | "done"
  | "clear"
  | "retry";

export interface ActionPreset {
  icon: LucideIcon;
  /** Where the icon goes: before the text (start) or after it (end, for "forward" actions). */
  iconPosition: "start" | "end";
  variant: NonNullable<ButtonProps["variant"]>;
  /** Key under `global.actions` for the default text. */
  labelKey: string;
  /** Sends the surrounding form when there is no onClick (type="submit", shows the form's loading). */
  submits?: boolean;
  /** Closes the surrounding Dialog when there is no onClick. */
  closesDialog?: boolean;
  /** Which StepFlowContext handler it calls when there is no onClick. */
  step?: "back" | "next";
}

export interface ActionButtonProps extends Omit<ButtonProps, "variant" | "startIcon" | "endIcon"> {
  action: ActionKind;
  /** Overrides the default text (falls back to children, then the preset's text). */
  label?: string;
  /** Only the icon, small icon size; the text becomes aria-label and tooltip. */
  iconOnly?: boolean;
  /** Text on desktop, only the icon on a phone (same breakpoint as the bottom sheet), e.g. Cancel in a three-button step footer. */
  iconOnlyOnMobile?: boolean;
  /** Escape hatch for the rare case that needs another look (e.g. an inline ghost cancel). */
  variant?: ButtonProps["variant"];
}
